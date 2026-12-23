import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { PROVIDER_ID, upsertPlayer } from "./player.js";
import { deletePlayerRows } from "./testing.js";

const AUTH = "/api/v1/cat-care/auth";
const playerId = randomUUID();
const email = `${playerId}@secret.example`;
const name = "不能印出的姓名";

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await deletePlayerRows(playerId);
});

describe("登入流程的執行紀錄", () => {
  it("資料庫錯誤時不印 Email、姓名", async () => {
    await upsertPlayer({ sub: playerId, email, name });
    const logs = (["error", "warn", "log", "info"] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => {}));
    vi.stubGlobal("fetch", async (input: string | URL | Request) =>
      new Request(input).url.endsWith("/userinfo")
        ? Response.json({ sub: randomUUID(), email, name })
        : Response.json({ access_token: "token", token_type: "Bearer" }),
    );
    const start = await app.request(`${AUTH}/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:5173" },
      body: JSON.stringify({ provider: PROVIDER_ID, callbackURL: "/" }),
    });
    const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
    const cookie = start.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");

    const res = await app.request(`${AUTH}/callback/${PROVIDER_ID}?code=code&state=${state}`, { headers: { cookie } });

    expect(res.status).toBe(500);
    const logged = logs.flatMap((log) => log.mock.calls).map((call) => call.map(String).join(" ")).join("\n");
    expect(logged).toContain("23505");
    expect(logged).not.toContain(email);
    expect(logged).not.toContain(name);
  });

  it("登入被拒仍導向 /login/callback", async () => {
    const start = await app.request(`${AUTH}/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:5173" },
      body: JSON.stringify({ provider: PROVIDER_ID, callbackURL: "/" }),
    });
    const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
    const cookie = start.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");

    const res = await app.request(`${AUTH}/callback/${PROVIDER_ID}?error=access_denied&state=${state}`, { headers: { cookie } });

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("/login/callback");
    expect(res.headers.get("location")).toContain("error=access_denied");
  });

  it("不存在的登入方式仍回 4xx,不是 500", async () => {
    const res = await app.request(`${AUTH}/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:5173" },
      body: JSON.stringify({ provider: "nope", callbackURL: "/" }),
    });

    expect(res.status).toBe(404);
  });
});
