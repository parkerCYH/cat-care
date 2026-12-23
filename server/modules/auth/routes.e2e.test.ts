import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import { upsertPlayer } from "./player.js";
import { deletePlayerRows, findPlayerRows, findSessionExpiry, setSessionExpiry } from "./testing.js";

const BASE = "/api/v1/cat-care";
const original = { ...env };
const createdIds: string[] = [];

beforeEach(() => {
  env.TEST_ACCOUNTS_ENABLED = "true";
});
afterEach(async () => {
  for (const id of createdIds.splice(0)) await deletePlayerRows(id);
  Object.assign(env, original);
  vi.unstubAllGlobals();
});

const list = async (cookie: string) => app.request(`${BASE}/cats`, { headers: { cookie } });

const createAccount = () => app.request(`${BASE}/auth/test-accounts`, { method: "POST" });

async function signIn() {
  const response = await createAccount();
  const { id } = (await response.json()) as { id: string };
  createdIds.push(id);
  const setCookie = response.headers.get("set-cookie") ?? "";
  return { id, setCookie, cookie: setCookie.split(";")[0]! };
}

describe("測試帳號", () => {
  it.each([
    ["開關沒開", { TEST_ACCOUNTS_ENABLED: undefined }],
    ["正式站", { VERCEL_ENV: "production" }],
    ["資料庫不是本機", { DATABASE_URL: "postgres://u:p@db.example.com/cat_care" }],
    ["資料庫名稱不對", { DATABASE_URL: "postgres://u:p@localhost:5435/other" }],
  ])("%s 時是 404", async (_name, override) => {
    Object.assign(env, override);
    expect((await createAccount()).status).toBe(404);
  });
});

describe("session", () => {
  it("cookie 是 httpOnly、Lax、30 天,登出後舊 cookie 回 401", async () => {
    const { cookie, setCookie } = await signIn();
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toContain("Max-Age=2592000");
    expect((await list(cookie)).status).toBe(200);

    const out = await app.request(`${BASE}/auth/sign-out`, {
      method: "POST",
      headers: { cookie, origin: "http://localhost:5173", "content-type": "application/json" },
      body: "{}",
    });
    expect(out.status).toBe(200);
    expect((await list(cookie)).status).toBe(401);
  });

  it("有在用會往後延,過期後回 401", async () => {
    const { id, cookie } = await signIn();
    const soon = new Date(Date.now() + 86400_000);
    await setSessionExpiry(id, soon);
    expect((await list(cookie)).headers.get("set-cookie")).toContain("Max-Age=2592000");
    expect((await findSessionExpiry(id)).getTime()).toBeGreaterThan(soon.getTime() + 27 * 86400_000);

    await setSessionExpiry(id, new Date(Date.now() - 1000));
    expect((await list(cookie)).status).toBe(401);
  });

  it("同一個編號再寫入只更新名字,不會多一筆", async () => {
    const { id } = await signIn();
    await upsertPlayer({ sub: id, email: `renamed-${id}@example.test`, name: "新名字" });
    expect(await findPlayerRows(id)).toMatchObject([{ name: "新名字" }]);
  });
});

describe("回報 commit 與登入服務狀態", () => {
  it.each([
    ["有 commit", "abc123", "abc123"],
    ["沒有 commit", undefined, null],
  ])("health %s", async (_name, sha, commit) => {
    env.VERCEL_GIT_COMMIT_SHA = sha;
    const response = await app.request(`${BASE}/health`);
    expect(await response.json()).toEqual({ status: "ok", commit });
  });

  it.each([
    ["有回應", () => Promise.resolve(new Response(null, { status: 401 })), true],
    ["連不到", () => Promise.reject(new TypeError("fetch failed")), false],
  ])("登入服務%s", async (_name, answer, reachable) => {
    vi.stubGlobal("fetch", answer);
    const response = await app.request(`${BASE}/auth/service`);
    expect(await response.json()).toEqual({ reachable });
  });
});
