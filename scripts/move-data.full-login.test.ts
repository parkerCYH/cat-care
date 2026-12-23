import { spawnSync, type ChildProcess } from "node:child_process";
import { createHmac } from "node:crypto";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SEED_SQL, TABLE_COUNTS } from "./move-data.fixture.js";

const root = resolve(import.meta.dirname, "..");
const adminUrl = process.env.DATABASE_URL!;
const names = ["move_real_source_test", "move_real_target_test"] as const;
const [sourceUrl, targetUrl] = names.map((name) =>
  Object.assign(new URL(adminUrl), { pathname: `/${name}` }).toString(),
) as [string, string];
process.env.PARKER_DATABASE_URL = sourceUrl;
process.env.DATABASE_URL = targetUrl;
process.env.HOUSE_PLAYER_ENABLED = "";

const email = "access@example.test";
const TOKEN = "move-data-test-session-token";
const CATS = ["e0000000-0000-4000-8000-000000000001", "e0000000-0000-4000-8000-000000000002"];
const record = (n: number) => `f0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const PATHS = [
  "/cats",
  ...CATS.flatMap((id) =>
    [
      "",
      "/players",
      "/timeline?from=2025-05-01&to=2025-05-31",
      "/bowel-movements",
      "/weight-records",
      "/fluid-injections",
      "/vomit-records",
      "/bloodwork-records",
      "/conversations",
    ].map((path) => `/cats/${id}${path}`),
  ),
  `/cats/${CATS[1]}/bloodwork-records/${record(6)}/health-advice`,
  `/cats/${CATS[1]}/bloodwork-jobs/${record(8)}`,
  `/cats/${CATS[1]}/conversations/${record(9)}/messages`,
].map((path) => `/api/v1/cat-care${path}`);

let parker: ChildProcess | undefined;
let parkerApi: typeof import("../tests/full-login/parker-api.js");

async function sql(url: string, text: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(text)).rows;
  } finally {
    await client.end();
  }
}

function npm(script: string, args: string[] = []) {
  const result = spawnSync("npm", ["run", "--silent", script, "--", ...args], {
    cwd: root,
    env: { ...process.env, MIGRATE_SOURCE_DATABASE_URL: sourceUrl, MIGRATE_TARGET_DATABASE_URL: targetUrl },
    encoding: "utf8",
    timeout: 60_000,
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

async function read(get: (path: string) => Promise<Response>) {
  const responses: Record<string, { status: number; body: unknown }> = {};
  for (const path of PATHS) {
    const response = await get(path);
    const text = await response.text();
    responses[path] = { status: response.status, body: response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text };
  }
  return responses;
}

beforeAll(async () => {
  for (const name of names) {
    await sql(adminUrl, `drop database if exists ${name} with (force)`);
    await sql(adminUrl, `create database ${name}`);
  }
  const client = new Client({ connectionString: sourceUrl });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: resolve(root, "../parker-api/drizzle") });
    await client.query(SEED_SQL);
    await client.query(
      `insert into app_auth.sessions (id, user_id, token, expires_at)
       select gen_random_uuid(), id, $1, now() + interval '1 day' from app_auth.players where email = $2`,
      [TOKEN, email],
    );
  } finally {
    await client.end();
  }
  parkerApi = await import("../tests/full-login/parker-api.js");
  const registered = parkerApi.registerApp("http://localhost:5173/api/v1/cat-care/auth/callback/parker");
  process.env.PARKER_CLIENT_ID = registered.clientId;
  process.env.PARKER_CLIENT_SECRET = registered.clientSecret;
  parker = await parkerApi.startParkerApi();
});

afterAll(async () => {
  if (parker) await parkerApi.stopParkerApi(parker);
  if (process.env.DATABASE_URL === targetUrl) {
    await (await import("../server/shared/db.js")).pool.end();
  }
  for (const name of names) await sql(adminUrl, `drop database if exists ${name} with (force)`);
});

describe("從 parker-api 實際的表結構搬資料", () => {
  it("照順序跑 migration、只看不寫、正式搬,API 回的資料跟搬之前相同", async () => {
    const before = await read((path) =>
      fetch(`${parkerApi.PARKER_ORIGIN}${path}`, { headers: { authorization: `Bearer ${TOKEN}` } }),
    );

    expect(npm("db:migrate:target")).toEqual({ status: 0, output: "migration 完成\n" });
    expect(npm("db:move", ["--dry-run"])).toMatchObject({ status: 0 });
    expect(await sql(targetUrl, "select 1 from auth.players")).toEqual([]);
    const moved = npm("db:move");
    expect(moved.output).toContain("完成:全部搬完並核對通過");
    for (const [table, count] of Object.entries(TABLE_COUNTS)) {
      expect(moved.output).toContain(`cat_care.${table}:來源 ${count} 筆,目的地 ${count} 筆,內容相同`);
    }

    await sql(
      targetUrl,
      `insert into auth.sessions (id, token, "userId", "expiresAt")
       select 'move-test', '${TOKEN}', id, now() + interval '1 day' from auth.players where email = '${email}'`,
    );
    const { default: app } = await import("../server/app.js");
    const { auth } = await import("../server/modules/auth/auth.js");
    const { name } = (await auth.$context).authCookies.sessionToken;
    const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(TOKEN).digest("base64");
    const cookie = `${name}=${encodeURIComponent(`${TOKEN}.${signature}`)}`;

    const after = await read(async (path) => app.request(path, { headers: { cookie } }));
    expect(PATHS.filter((path) => before[path]!.status !== 200)).toEqual([`/api/v1/cat-care/cats/${CATS[1]}`]);
    const playersPaths = CATS.map((id) => `/api/v1/cat-care/cats/${id}/players`);
    const images = new Map(
      (await sql(targetUrl, "select id, image from auth.players")).map((row) => [row.id, row.image]),
    );
    for (const path of playersPaths) {
      before[path]!.body = (before[path]!.body as { id: string; avatarUrl: string | null }[]).map(
        ({ avatarUrl, ...player }) => {
          expect(images.get(player.id)).toBe(avatarUrl);
          return player;
        },
      );
    }
    expect(after).toEqual(before);
    const empty = PATHS.filter((path) => {
      const body = after[path]!.body;
      return after[path]!.status === 200 && Object.values(body as object).every((value) => Array.isArray(value) && value.length === 0);
    });
    expect(empty).toEqual(
      ["weight-records", "fluid-injections", "vomit-records", "bloodwork-records", "conversations"].map(
        (resource) => `/api/v1/cat-care/cats/${CATS[0]}/${resource}`,
      ),
    );
  });

  it("搬過來的人用 Google 登入,接到同一個編號並看得到原本的資料", async () => {
    const { createBrowser, CAT_CARE_ORIGIN } = await import("../tests/full-login/browser.js");
    const [moved] = await sql(targetUrl, `select id from auth.players where email = '${email}'`);
    await sql(targetUrl, "delete from auth.sessions");
    const browser = createBrowser();
    const started = await browser.call("/api/v1/cat-care/auth/sign-in/social", "POST", {
      provider: "parker",
      callbackURL: "/login/callback",
      errorCallbackURL: "/login/callback",
    });
    const { url } = (await started.json()) as { url: string };
    const google = await browser.follow(url, (next) => next.hostname === "accounts.google.com");
    const code = Buffer.from(JSON.stringify({ sub: email, email, name: "access" })).toString("base64url");
    const landed = await browser.follow(
      `${google.searchParams.get("redirect_uri")}?${new URLSearchParams({ code, state: google.searchParams.get("state")! })}`,
      (next) => next.origin === CAT_CARE_ORIGIN && next.pathname === "/login/callback",
    );
    expect(landed.searchParams.get("error")).toBeNull();

    const session = (await (await browser.call("/api/v1/cat-care/auth/get-session")).json()) as { user: { id: string } };
    expect(session.user.id).toBe(moved!.id);
    const cats = await browser.call("/api/v1/cat-care/cats");
    expect(cats.status).toBe(200);
    expect(JSON.stringify(await cats.json())).toContain("咪一");
    const weights = await browser.call(`/api/v1/cat-care/cats/${CATS[1]}/weight-records`);
    expect(weights.status).toBe(200);
    expect(JSON.stringify(await weights.json())).toContain(record(3));
  });
});
