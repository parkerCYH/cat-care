import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SEED_PLAYERS, SEED_SQL, TABLE_COUNTS, UNUSED } from "./move-data.fixture.js";

const ROOT = resolve(import.meta.dirname, "..");
const adminUrl = process.env.DATABASE_URL!;
const names = ["move_source_test", "move_target_test", "move_migrate_test"] as const;
const [sourceUrl, targetUrl, migrateUrl] = names.map((name) =>
  Object.assign(new URL(adminUrl), { pathname: `/${name}` }).toString(),
) as [string, string, string];

const CAT_TABLES = Object.keys(TABLE_COUNTS).map((name) => `cat_care.${name}`);
const SOURCE_TABLES = ["app_auth.players", "app_auth.player_grants", "app_auth.sessions", ...CAT_TABLES];
const TARGET_TABLES = ["auth.players", "auth.accounts", "auth.sessions", "auth.verifications", ...CAT_TABLES];
const COUNTS = [
  ["auth.players", SEED_PLAYERS.length],
  ...Object.entries(TABLE_COUNTS).map(([name, count]) => [`cat_care.${name}`, count]),
] as [string, number][];

async function withClient<T>(url: string, work: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("set timezone = 'UTC'");
    return await work(client);
  } finally {
    await client.end();
  }
}

const sql = (url: string, text: string) => withClient(url, async (client) => (await client.query(text)).rows);

const snapshot = (url: string, tables: string[]) =>
  withClient(url, async (client) => {
    const result: Record<string, string[]> = {};
    for (const table of tables) {
      const { rows } = await client.query(`select to_jsonb(t)::text as row from ${table} t order by 1`);
      result[table] = rows.map(({ row }) => row);
    }
    return result;
  });

const migrateFolder = (url: string) =>
  withClient(url, (client) => migrate(drizzle(client), { migrationsFolder: resolve(ROOT, "drizzle") }));

function run(script: string, env: Record<string, string>, args: string[] = []) {
  const clean = { ...process.env, MIGRATE_SOURCE_DATABASE_URL: "", MIGRATE_TARGET_DATABASE_URL: "", ...env };
  return new Promise<{ code: number; output: string }>((done) => {
    execFile(
      resolve(ROOT, "node_modules/.bin/tsx"),
      [resolve(ROOT, "scripts", script), ...args],
      { env: clean, cwd: ROOT },
      (error, stdout, stderr) => done({ code: error ? Number(error.code) : 0, output: stdout + stderr }),
    );
  });
}

const move = (args: string[] = [], source = sourceUrl, target = targetUrl) =>
  run("move-data.ts", { MIGRATE_SOURCE_DATABASE_URL: source, MIGRATE_TARGET_DATABASE_URL: target }, args);

const emptyTarget = async () => Object.values(await snapshot(targetUrl, TARGET_TABLES)).flat();

function expectNoSecrets(output: string) {
  expect(output).not.toMatch(/postgres(ql)?:\/\/|@example\.test|localhost|咪|密語/);
}

async function recreate(name: string) {
  await sql(adminUrl, `drop database if exists ${name} with (force)`);
  await sql(adminUrl, `create database ${name}`);
}

beforeAll(async () => {
  for (const name of names) await recreate(name);
  await migrateFolder(targetUrl);
});

beforeEach(async () => {
  await recreate(names[0]);
  await migrateFolder(sourceUrl);
  await sql(
    sourceUrl,
    `drop schema auth cascade;
     create schema app_auth;
     create table app_auth.players (id uuid primary key, email text not null unique, name text not null,
       email_verified boolean not null default false, avatar_url text,
       created_at timestamptz not null default now(), updated_at timestamptz not null default now());
     create table app_auth.player_grants (id uuid, player_id uuid not null references app_auth.players(id), rule text not null);
     create table app_auth.sessions (id text primary key, user_id uuid not null);
     ${SEED_SQL}`,
  );
  await sql(targetUrl, `truncate ${TARGET_TABLES.join(", ")} cascade; drop schema if exists fault cascade`);
});

afterAll(async () => {
  for (const name of names) await sql(adminUrl, `drop database if exists ${name} with (force)`);
  await sql(adminUrl, "drop role if exists move_reader_test");
});

async function addFault(table: string, body: string) {
  await sql(
    targetUrl,
    `create schema fault;
     create function fault.run() returns trigger language plpgsql as $$ begin ${body} end $$;
     create trigger fault before insert on ${table} for each row execute function fault.run();`,
  );
}

async function expectStopped(message: string) {
  const { code, output } = await move();
  expect(output).toContain(message);
  expect(code).not.toBe(0);
  expectNoSecrets(output);
  expect(await emptyTarget()).toEqual([]);
}

describe("搬資料", () => {
  it("12 張表與帳號的內容、時間、編號都相同,來源不變", async () => {
    const before = await snapshot(sourceUrl, SOURCE_TABLES);
    const { code, output } = await move();

    for (const [table, count] of COUNTS) {
      expect(count).toBeGreaterThan(0);
      expect(output).toContain(`${table}:來源 ${count} 筆,目的地 ${count} 筆,內容相同`);
    }
    expect(code).toBe(0);
    expectNoSecrets(output);

    const after = await snapshot(targetUrl, TARGET_TABLES);
    for (const table of CAT_TABLES) expect(after[table]).toEqual(before[table]);
    const players = `select to_jsonb(t)::text as row from (select id, email, COLUMNS from TABLE) t order by 1`;
    expect(
      await sql(
        targetUrl,
        players
          .replace("COLUMNS", `name, "emailVerified" as verified, image, "createdAt" as c, "updatedAt" as u`)
          .replace("TABLE", "auth.players"),
      ),
    ).toEqual(
      await sql(
        sourceUrl,
        players
          .replace("COLUMNS", "name, email_verified as verified, avatar_url as image, created_at as c, updated_at as u")
          .replace("TABLE", `app_auth.players where id <> '${UNUSED}'`),
      ),
    );
    const ids = await sql(targetUrl, "select id from auth.players order by id");
    expect(ids.map((row) => row.id)).toEqual(SEED_PLAYERS);
    expect([after["auth.sessions"], after["auth.accounts"]]).toEqual([[], []]);
    expect(await snapshot(sourceUrl, SOURCE_TABLES)).toEqual(before);
  });

  it("來源和目的地同時多一個欄位:值一起搬過去", async () => {
    const addColumn = "alter table cat_care.cats add column color text";
    await sql(sourceUrl, `${addColumn}; update cat_care.cats set color = 'orange'`);
    await sql(targetUrl, addColumn);
    try {
      const { code, output } = await move();

      expect(code).toBe(0);
      expectNoSecrets(output);
      const colors = await sql(targetUrl, "select color from cat_care.cats");
      expect(colors).toEqual(Array(TABLE_COUNTS.cats).fill({ color: "orange" }));
    } finally {
      await sql(targetUrl, "alter table cat_care.cats drop column color");
    }
  });

  it("來源和目的地同時多一張表:停下來,目的地沒有寫入", async () => {
    const addTable = "create table cat_care.medications (id int primary key, name text)";
    await sql(sourceUrl, `${addTable}; insert into cat_care.medications values (1, 'pill')`);
    await sql(targetUrl, addTable);
    try {
      await expectStopped("沒有列到:cat_care.medications");
    } finally {
      await sql(targetUrl, "drop table cat_care.medications");
    }
  });

  it("只看不寫:印出每張表會搬幾筆,目的地沒有寫入", async () => {
    const { code, output } = await move(["--dry-run"]);
    for (const [table, count] of COUNTS) expect(output).toContain(`${table}:會搬 ${count} 筆`);
    expect(code).toBe(0);
    expectNoSecrets(output);
    expect(await emptyTarget()).toEqual([]);
  });

  it("來源用唯讀的交易開", async () => {
    await sql(
      sourceUrl,
      `create function public.probe() returns boolean language plpgsql volatile as $$ begin
         if current_setting('transaction_read_only') <> 'on'
           or current_setting('transaction_isolation') <> 'repeatable read' then
           raise exception using errcode = 'P0001';
         end if;
         return true;
       end $$;
       alter table cat_care.messages enable row level security;
       alter table cat_care.messages force row level security;
       create policy probe on cat_care.messages using (public.probe());
       drop role if exists move_reader_test;
       create role move_reader_test login password 'move_reader_test';
       grant usage on schema app_auth, cat_care to move_reader_test;
       grant select on all tables in schema app_auth, cat_care to move_reader_test;`,
    );
    const reader = Object.assign(new URL(sourceUrl), {
      username: "move_reader_test",
      password: "move_reader_test",
    }).toString();
    const { code, output } = await move(["--dry-run"], reader);
    expect(output).toContain(`cat_care.messages:會搬 ${TABLE_COUNTS.messages} 筆`);
    expect(code).toBe(0);
  });

  it("搬到一半來源有新的寫入,仍是同一個時間點的資料", async () => {
    await addFault("cat_care.cats", "perform pg_advisory_xact_lock(4242); return new;");
    await withClient(targetUrl, async (blocker) => {
      await blocker.query("select pg_advisory_lock(4242)");
      const running = move();
      await vi.waitFor(async () => {
        const waiting = await blocker.query("select 1 from pg_locks where locktype = 'advisory' and not granted");
        expect(waiting.rowCount).toBe(1);
      }, 20_000);
      await sql(sourceUrl, "update cat_care.messages set content = '搬到一半改的'");
      await blocker.query("select pg_advisory_unlock(4242)");
      const { code, output } = await running;
      expect(output).toContain("完成:全部搬完並核對通過");
      expect(code).toBe(0);
    });
    const changed = await sql(targetUrl, "select 1 from cat_care.messages where content = '搬到一半改的'");
    expect(changed).toEqual([]);
  });

  it.each([
    ["筆數不對", "cat_care.messages", "return null;", "筆數不符"],
    ["內容不對", "cat_care.messages", "new.content := 'x'; return new;", "內容不符"],
    ["寫到一半出錯", "cat_care.messages", "raise exception using errcode = 'P0001';", "錯誤代碼 P0001"],
  ])("%s:停下來,目的地沒有資料", async (_label, table, body, message) => {
    await addFault(table, body);
    await expectStopped(message);
  });

  it("目的地的表不是空的", async () => {
    await sql(
      targetUrl,
      `insert into auth.verifications (id, identifier, value, "expiresAt") values ('v', 'i', 'v', now())`,
    );
    const { code, output } = await move();
    expect(output).toContain("停止:目的地的 auth.verifications 不是空的");
    expect(code).not.toBe(0);
    expect((await sql(targetUrl, "select 1 from auth.players")).length).toBe(0);
  });

  it.each([
    ["cats", "chip_player_id"],
    ["health_advice", "requested_by"],
  ])("%s.%s 指到的帳號不存在", async (table, column) => {
    await sql(sourceUrl, `update cat_care.${table} set ${column} = gen_random_uuid()`);
    await expectStopped("個被紀錄指到的帳號不存在");
  });

  it("有處理中的辨識作業:停下來,說明件數與建立時間", async () => {
    await sql(sourceUrl, "update cat_care.bloodwork_jobs set status = 'processing'");
    await expectStopped(`停止:還有 ${TABLE_COUNTS.bloodwork_jobs} 件處理中的驗血辨識作業`);
    expect((await move(["--dry-run"])).output).toMatch(/建立於 2025-05-01 00:00:00 UTC\(\d+ 分鐘前\)/);
  });

  it.each([
    ["多欄位", "alter table cat_care.cats add column color text", "來源多出:cat_care.cats.color text"],
    ["少欄位", "alter table cat_care.cats drop column notes", "來源缺少:cat_care.cats.notes text"],
    ["型別不同", "alter table cat_care.cats alter column birthdate type text", "來源缺少:cat_care.cats.birthdate date"],
    ["多一張表", "create table cat_care.toys (id uuid)", "來源多出:cat_care.toys.id uuid"],
    ["少一張表", "drop table cat_care.messages", "來源缺少:cat_care.messages.content text"],
    ["帳號多欄位", "alter table app_auth.players add column phone text", "來源多出:app_auth.players.phone text"],
  ])("來源%s:停下來", async (_label, change, message) => {
    await sql(sourceUrl, change);
    await expectStopped(message);
  });

  it("來源和目的地是同一個資料庫:拒絕", async () => {
    const same = new URL(targetUrl);
    same.hostname = "127.0.0.1";
    const { code, output } = await move([], same.toString(), targetUrl);
    expect(output).toContain("拒絕執行:來源和目的地是同一個資料庫");
    expect(code).not.toBe(0);
  });

  it("正式用的 migration:沒指定目的地就拒絕,指定時可重跑,出錯只印代碼", async () => {
    const refused = await run("migrate-target.ts", {});
    expect(refused.output).toContain("拒絕執行");
    expect(refused.code).not.toBe(0);
    await recreate(names[2]);
    for (let round = 0; round < 2; round += 1) {
      const done = await run("migrate-target.ts", { MIGRATE_TARGET_DATABASE_URL: migrateUrl });
      expect(done).toEqual({ code: 0, output: "migration 完成\n" });
    }
    const created = await sql(
      migrateUrl,
      `select table_schema || '.' || table_name as name from information_schema.tables
       where table_schema in ('auth', 'cat_care')`,
    );
    expect(created.map((row) => row.name).sort()).toEqual([...TARGET_TABLES].sort());
    await recreate(names[2]);
    await sql(migrateUrl, "create schema cat_care");
    const failed = await run("migrate-target.ts", { MIGRATE_TARGET_DATABASE_URL: migrateUrl });
    expect(failed).toEqual({ code: 1, output: "migration 失敗。錯誤代碼 42P06\n" });
  });
});

const MOVED_TABLES = COUNTS.map(([table]) => table);
const PLAYER_REFERENCES = [
  ["cats", "chip_player_id"],
  ["cat_players", "player_id"],
  ["bowel_movements", "recorded_by"],
  ["weight_records", "measured_by"],
  ["fluid_injections", "injected_by"],
  ["vomit_records", "recorded_by"],
  ["bloodwork_records", "recorded_by"],
  ["health_advice", "requested_by"],
  ["bloodwork_jobs", "requested_by"],
  ["conversations", "created_by"],
];

const assign = (column: string, value: string) => `new.${column} := ${value}; return new;`;

const TAMPER: Record<string, string> = {
  "auth.players": assign("name", "'x'"),
  "cat_care.cats": assign("name", "'x'"),
  "cat_care.cat_players": assign(
    "player_id",
    `case new.player_id when '${SEED_PLAYERS[0]}'::uuid then '${SEED_PLAYERS[2]}'::uuid else '${SEED_PLAYERS[3]}'::uuid end`,
  ),
  "cat_care.bowel_movements": assign("notes", "'x'"),
  "cat_care.weight_records": assign("notes", "'x'"),
  "cat_care.fluid_injections": assign("notes", "'x'"),
  "cat_care.vomit_records": assign("notes", "'x'"),
  "cat_care.bloodwork_records": assign("glu", "99"),
  "cat_care.health_advice": assign("advice", "'{}'::jsonb"),
  "cat_care.health_advice_bloodwork_records": `
    insert into cat_care.bloodwork_records (id, cat_id, recorded_by, recorded_at, status)
      select gen_random_uuid(), cat_id, recorded_by, recorded_at, status from cat_care.bloodwork_records limit 1
      returning id into new.bloodwork_record_id;
    return new;`,
  "cat_care.bloodwork_jobs": assign("status", "'failed'"),
  "cat_care.conversations": assign("created_at", "new.created_at + interval '1 microsecond'"),
  "cat_care.messages": assign("content", "'x'"),
};

const OCCUPY: Record<string, string> = {
  "auth.players": `insert into auth.players (id, email, name) values (gen_random_uuid(), 'o', 'o')`,
  "auth.accounts": `insert into auth.accounts (id, "accountId", "providerId", "userId") values ('o', 'o', 'o', gen_random_uuid())`,
  "auth.sessions": `insert into auth.sessions (id, token, "userId", "expiresAt") values ('o', 'o', gen_random_uuid(), now())`,
  "auth.verifications": `insert into auth.verifications (id, identifier, value, "expiresAt") values ('o', 'o', 'o', now())`,
};

async function expectNothingLeft(expected: string) {
  const { code, output } = await move();
  expect(output).toContain(expected);
  expect(output).not.toContain("完成:");
  expect(code).not.toBe(0);
  expectNoSecrets(output);
  expect(await emptyTarget()).toEqual([]);
}

describe("搬資料:每張表各過一次", () => {
  it("假資料在來源的每張表、每個欄位都有值", async () => {
    const columns = await sql(
      sourceUrl,
      `select table_schema || '.' || table_name as "table", column_name as "column" from information_schema.columns
       where table_schema = 'cat_care' or (table_schema = 'app_auth' and table_name = 'players')`,
    );
    const empty: string[] = [];
    for (const { table, column } of columns) {
      const [{ count }] = await sql(sourceUrl, `select count("${column}")::int as count from ${table}`);
      if (count === 0) empty.push(`${table}.${column}`);
    }
    expect(columns.length).toBeGreaterThan(MOVED_TABLES.length);
    expect(empty).toEqual([]);
  });

  it.each(MOVED_TABLES)("%s 筆數不對:停下來,目的地沒有資料", async (table) => {
    await addFault(table, "return null;");
    await expectNothingLeft(`${table}:來源 ${new Map(COUNTS).get(table)} 筆,目的地 0 筆,筆數不符`);
  });

  it.each(MOVED_TABLES)("%s 內容不對:停下來,目的地沒有資料", async (table) => {
    await addFault(table, TAMPER[table]!);
    const count = new Map(COUNTS).get(table);
    await expectNothingLeft(`${table}:來源 ${count} 筆,目的地 ${count} 筆,內容不符`);
  });

  it.each(MOVED_TABLES)("%s 寫到一半出錯:停下來,目的地沒有資料", async (table) => {
    await addFault(table, "raise exception using errcode = 'P0001';");
    await expectNothingLeft("錯誤代碼 P0001");
  });

  it.each(TARGET_TABLES)("目的地的 %s 不是空的:停下來,什麼都不寫", async (table) => {
    let insert = OCCUPY[table];
    if (!insert) {
      const [{ row }] = await sql(sourceUrl, `select to_jsonb(t)::text as row from ${table} t limit 1`);
      insert = `insert into ${table} select * from jsonb_populate_record(null::${table}, '${row}'::jsonb)`;
    }
    await sql(targetUrl, `set session_replication_role = replica; ${insert}`);
    const before = await snapshot(targetUrl, TARGET_TABLES);
    const { code, output } = await move();
    expect(output).toBe(`停止:目的地的 ${table} 不是空的\n`);
    expect(code).not.toBe(0);
    expect(await snapshot(targetUrl, TARGET_TABLES)).toEqual(before);
  });

  it.each(PLAYER_REFERENCES)("%s.%s 指到不存在的帳號:停下來", async (table, column) => {
    await sql(sourceUrl, `update cat_care.${table} set ${column} = gen_random_uuid()`);
    await expectStopped("個被紀錄指到的帳號不存在");
  });

  it("輸出整份只有每張表的筆數與結果", async () => {
    const dry = await move(["--dry-run"]);
    expect(dry.output).toBe(
      [...COUNTS.map(([table, count]) => `${table}:會搬 ${count} 筆`), "只看不寫:目的地沒有任何寫入", ""].join("\n"),
    );
    const real = await move();
    expect(real.output).toBe(
      [
        ...COUNTS.map(([table, count]) => `${table}:來源 ${count} 筆,目的地 ${count} 筆,內容相同`),
        "完成:全部搬完並核對通過",
        "",
      ].join("\n"),
    );
  });

  it("搬到一半來源的每張表都有新寫入,搬過去的仍是開始時的資料", async () => {
    const before = await snapshot(sourceUrl, SOURCE_TABLES);
    await addFault("auth.players", "perform pg_advisory_xact_lock(4343); return new;");
    await withClient(targetUrl, async (blocker) => {
      await blocker.query("select pg_advisory_lock(4343)");
      const running = move();
      await vi.waitFor(async () => {
        const waiting = await blocker.query("select 1 from pg_locks where locktype = 'advisory' and not granted");
        expect(waiting.rowCount).toBe(1);
      }, 20_000);
      await sql(
        sourceUrl,
        `update app_auth.players set name = name || '改';
         update cat_care.cats set notes = '改';
         insert into cat_care.cat_players select cat_id, '${SEED_PLAYERS[3]}' from cat_care.cat_players limit 1;
         update cat_care.bowel_movements set notes = '改';
         update cat_care.weight_records set notes = '改';
         update cat_care.fluid_injections set notes = '改';
         update cat_care.vomit_records set notes = '改';
         update cat_care.bloodwork_records set glu = 99;
         update cat_care.health_advice set advice = '{}';
         delete from cat_care.health_advice_bloodwork_records;
         update cat_care.bloodwork_jobs set status = 'processing';
         update cat_care.conversations set created_at = now();
         update cat_care.messages set content = '改';`,
      );
      await blocker.query("select pg_advisory_unlock(4343)");
      const { code, output } = await running;
      expect(output).toContain("完成:全部搬完並核對通過");
      expect(code).toBe(0);
    });
    const changed = await snapshot(sourceUrl, SOURCE_TABLES);
    for (const table of CAT_TABLES) expect(changed[table]).not.toEqual(before[table]);
    const after = await snapshot(targetUrl, TARGET_TABLES);
    for (const table of CAT_TABLES) expect(after[table]).toEqual(before[table]);
    expect(await sql(targetUrl, "select 1 from auth.players where name like '%改'")).toEqual([]);
  });

  it("處理中的作業有幾件就說幾件,已完成的不算,只看不寫也停", async () => {
    await sql(
      sourceUrl,
      `insert into cat_care.bloodwork_jobs (id, cat_id, requested_by, status, created_at)
         select gen_random_uuid(), cat_id, requested_by, 'processing', now() - interval '10 minutes'
         from cat_care.bloodwork_jobs, generate_series(1, 2)`,
    );
    await expectStopped("停止:還有 2 件處理中的驗血辨識作業");
    const dry = await move(["--dry-run"]);
    expect(dry.output).toContain("停止:還有 2 件處理中的驗血辨識作業");
    expect(dry.output).not.toContain("會搬");
    expect(dry.code).not.toBe(0);
    const statuses = await sql(sourceUrl, "select status from cat_care.bloodwork_jobs order by status");
    expect(statuses.map((row) => row.status)).toEqual(["processing", "processing", "success"]);
  });
});
