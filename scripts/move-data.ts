import { randomInt } from "node:crypto";
import { Client } from "pg";

class MoveRefused extends Error {}

const CAT_CARE_TABLES = [
  { name: "cats", players: ["chip_player_id"] },
  { name: "cat_players", players: ["player_id"] },
  { name: "bowel_movements", players: ["recorded_by"] },
  { name: "weight_records", players: ["measured_by"] },
  { name: "fluid_injections", players: ["injected_by"] },
  { name: "vomit_records", players: ["recorded_by"] },
  { name: "bloodwork_records", players: ["recorded_by"] },
  { name: "health_advice", players: ["requested_by"] },
  { name: "health_advice_bloodwork_records", players: [] },
  { name: "bloodwork_jobs", players: ["requested_by"] },
  { name: "conversations", players: ["created_by"] },
  { name: "messages", players: [] },
];

const REFERENCED_PLAYERS = CAT_CARE_TABLES.flatMap((table) =>
  table.players.map(
    (column) => `select ${column} as player_id from cat_care.${table.name} where ${column} is not null`,
  ),
).join(" union ");

const USED_CAT_CARE = `
  select player_id from app_auth.player_grants where rule = 'catCare.access'
  union ${REFERENCED_PLAYERS}`;

const PLAYER_FIELDS = `id, email, "emailVerified", name, image, "createdAt", "updatedAt"`;

const PLAYERS = {
  target: "auth.players",
  into: `auth.players (${PLAYER_FIELDS})`,
  columns: PLAYER_FIELDS,
  source: `select id, email, email_verified as "emailVerified", name, avatar_url as image,
      created_at as "createdAt", updated_at as "updatedAt"
    from app_auth.players where id in (${USED_CAT_CARE})`,
};

const TABLES = [
  PLAYERS,
  ...CAT_CARE_TABLES.map((table) => ({
    target: `cat_care.${table.name}`,
    into: `cat_care.${table.name}`,
    columns: "*",
    source: `select * from cat_care.${table.name}`,
  })),
];

const TARGET_TABLES = [
  ...TABLES.map((table) => table.target),
  "auth.accounts",
  "auth.sessions",
  "auth.verifications",
];

const SOURCE_PLAYER_COLUMNS = [
  "avatar_url text",
  "created_at timestamptz",
  "email text",
  "email_verified bool",
  "id uuid",
  "name text",
  "updated_at timestamptz",
].map((column) => `app_auth.players.${column}`);

async function readRows(client: Client, query: string) {
  const result = await client.query<{ row: string }>(`select to_jsonb(t)::text as row from (${query}) t`);
  return result.rows.map(({ row }) => row).sort();
}

async function readColumns(client: Client, condition: string) {
  const result = await client.query<{ column: string }>(
    `select table_schema || '.' || table_name || '.' || column_name || ' ' || udt_name as "column"
     from information_schema.columns where ${condition}`,
  );
  return result.rows.map((row) => row.column);
}

async function begin(client: Client, mode: string) {
  await client.query(`begin ${mode}`);
  await client.query("set local timezone = 'UTC'");
  await client.query("set local datestyle = 'ISO'");
  await client.query("set local extra_float_digits = 1");
}

async function assertDifferentDatabases(source: Client, target: Client) {
  const key = [randomInt(2 ** 31 - 1), randomInt(2 ** 31 - 1)];
  await target.query("select pg_advisory_xact_lock($1, $2)", key);
  const seen = await source.query(
    `select 1 from pg_locks where locktype = 'advisory' and classid = $1::int::oid and objid = $2::int::oid
     and database = (select oid from pg_database where datname = current_database())`,
    key,
  );
  if (seen.rowCount) throw new MoveRefused("拒絕執行:來源和目的地是同一個資料庫");
}

async function assertTargetEmpty(target: Client) {
  for (const table of TARGET_TABLES) {
    const found = await target.query(`select 1 from ${table} limit 1`);
    if (found.rowCount) throw new MoveRefused(`停止:目的地的 ${table} 不是空的`);
  }
}

async function assertSourceShape(source: Client, target: Client) {
  const targetColumns = await readColumns(target, "table_schema = 'cat_care'");
  const unlisted = [...new Set(targetColumns.map((column) => column.slice(0, column.lastIndexOf("."))))]
    .filter((table) => !TARGET_TABLES.includes(table))
    .sort();
  if (unlisted.length) {
    throw new MoveRefused(["停止:有不在搬移名單的表", ...unlisted.map((table) => `沒有列到:${table}`)].join("\n"));
  }
  const expected = [...SOURCE_PLAYER_COLUMNS, ...targetColumns];
  const actual = await readColumns(
    source,
    "table_schema = 'cat_care' or (table_schema = 'app_auth' and table_name = 'players')",
  );
  const missing = expected.filter((column) => !actual.includes(column)).sort();
  const extra = actual.filter((column) => !expected.includes(column)).sort();
  if (missing.length || extra.length) {
    throw new MoveRefused(
      [
        "停止:來源的表或欄位跟預期不同",
        ...missing.map((column) => `來源缺少:${column}`),
        ...extra.map((column) => `來源多出:${column}`),
      ].join("\n"),
    );
  }
}

async function assertNoProcessingJobs(source: Client) {
  const { rows } = await source.query<{ created: string; minutes: number }>(
    `select to_char(created_at, 'YYYY-MM-DD HH24:MI:SS "UTC"') as created,
       floor(extract(epoch from now() - created_at) / 60)::int as minutes
     from cat_care.bloodwork_jobs where status = 'processing' order by created_at`,
  );
  if (rows.length === 0) return;
  throw new MoveRefused(
    [
      `停止:還有 ${rows.length} 件處理中的驗血辨識作業`,
      ...rows.map((job) => `建立於 ${job.created}(${job.minutes} 分鐘前)`),
    ].join("\n"),
  );
}

async function assertReferencedPlayersExist(source: Client) {
  const result = await source.query<{ count: string }>(
    `select count(*) from (${REFERENCED_PLAYERS}) r
     where not exists (select 1 from app_auth.players p where p.id = r.player_id)`,
  );
  const count = Number(result.rows[0]!.count);
  if (count > 0) throw new MoveRefused(`停止:有 ${count} 個被紀錄指到的帳號不存在`);
}

async function move(source: Client, target: Client, dryRun: boolean) {
  await begin(source, "isolation level repeatable read, read only");
  await begin(target, dryRun ? "read only" : "");
  await assertDifferentDatabases(source, target);
  if (!dryRun) await target.query(`lock table ${TARGET_TABLES.join(", ")} in exclusive mode`);
  await assertTargetEmpty(target);
  await assertSourceShape(source, target);
  await assertNoProcessingJobs(source);
  await assertReferencedPlayersExist(source);

  if (dryRun) {
    for (const table of TABLES) {
      console.log(`${table.target}:會搬 ${(await readRows(source, table.source)).length} 筆`);
    }
    console.log("只看不寫:目的地沒有任何寫入");
    return;
  }

  let failed = false;
  for (const table of TABLES) {
    const rows = await readRows(source, table.source);
    await target.query(
      `insert into ${table.into}
       select ${table.columns} from jsonb_populate_recordset(null::${table.target}, $1::jsonb)`,
      [`[${rows.join(",")}]`],
    );
    const written = await readRows(target, `select ${table.columns} from ${table.target}`);
    const sameCount = written.length === rows.length;
    const sameContent = sameCount && written.every((row, index) => row === rows[index]);
    failed ||= !sameContent;
    const verdict = sameContent ? "內容相同" : sameCount ? "內容不符" : "筆數不符";
    console.log(`${table.target}:來源 ${rows.length} 筆,目的地 ${written.length} 筆,${verdict}`);
  }
  if (failed) throw new MoveRefused("停止:核對沒過");

  await target.query("commit");
  console.log("完成:全部搬完並核對通過");
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--dry-run")) throw new MoveRefused("只接受 --dry-run 這個參數");
  const sourceUrl = process.env.MIGRATE_SOURCE_DATABASE_URL;
  const targetUrl = process.env.MIGRATE_TARGET_DATABASE_URL;
  if (!sourceUrl || !targetUrl) {
    throw new MoveRefused("要同時設定 MIGRATE_SOURCE_DATABASE_URL 和 MIGRATE_TARGET_DATABASE_URL");
  }
  const source = new Client({ connectionString: sourceUrl });
  const target = new Client({ connectionString: targetUrl });
  source.on("error", () => {});
  target.on("error", () => {});
  try {
    await source.connect();
    await target.connect();
    await move(source, target, args.includes("--dry-run"));
  } finally {
    await Promise.allSettled([source.end(), target.end()]);
  }
}

try {
  await main();
} catch (error) {
  const code = (error as { code?: unknown }).code;
  console.error(
    error instanceof MoveRefused ? error.message : `失敗,什麼都沒寫入。錯誤代碼 ${String(code ?? "不明")}`,
  );
  process.exitCode = 1;
}
