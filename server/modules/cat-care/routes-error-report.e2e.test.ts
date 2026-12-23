import { randomUUID } from "node:crypto";
import * as Sentry from "@sentry/node";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { auth } from "../auth/index.js";
import * as catRepo from "./repository.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("../../shared/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../shared/env.js")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

const BASE = "/api/v1/cat-care";
const sentEvent = () => {
  expect(Sentry.captureEvent).toHaveBeenCalledTimes(1);
  return vi.mocked(Sentry.captureEvent).mock.calls[0]![0];
};

describe("error report", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(Sentry.captureEvent).mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanupCatCarePlayers();
  });

  it("tags the app and leaves out what the user typed", async () => {
    const { cookie } = await newCatCarePlayer();
    const res = await app.request(`${BASE}/cats`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "secret-user-text\u0000" }),
    });
    expect(res.status).toBe(500);
    const event = sentEvent();
    expect(event.tags).toMatchObject({ app: "cat-care", route: `${BASE}/cats` });
    expect(event.exception?.values?.[0]?.value).toBe("code=22021");
    expect(JSON.stringify(event)).not.toContain("secret-user-text");
  });

  it("錯誤與 cause 裡引號內的字送出前遮掉", async () => {
    const { cookie } = await newCatCarePlayer();
    vi.spyOn(catRepo, "createCat").mockRejectedValueOnce(
      new Error('boom "secret-user-text"', { cause: new Error("no match for 'secret-user-text'") }),
    );
    const res = await app.request(`${BASE}/cats`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "cat" }),
    });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "internal_server_error", message: "An unexpected error occurred" });
    const event = sentEvent();
    expect(event.exception?.values?.map((value) => value.value)).toEqual(["no match for '[已遮掉]'", 'boom "[已遮掉]"']);
    expect(JSON.stringify(event)).not.toContain("secret-user-text");
  });

  it("沒登入時出錯,路徑仍是路由樣式", async () => {
    vi.spyOn(auth.api, "getSession").mockRejectedValueOnce(new Error("boom"));
    const catId = randomUUID();
    const res = await app.request(`${BASE}/cats/${catId}`);
    expect(res.status).toBe(500);
    const event = sentEvent();
    expect(event.tags).toMatchObject({ route: `${BASE}/cats/{catId}`, method: "GET", status_code: "500" });
    expect(event.user).toBeUndefined();
    expect(JSON.stringify(event)).not.toContain(catId);
  });

  it("呼叫端的錯 400、401、404 都不送", async () => {
    const { cookie } = await newCatCarePlayer();
    const post = (body: string) =>
      app.request(`${BASE}/cats`, { method: "POST", headers: { "content-type": "application/json", cookie }, body });
    expect((await post("{bad")).status).toBe(400);
    expect((await post("{}")).status).toBe(400);
    expect((await app.request(`${BASE}/cats`)).status).toBe(401);
    expect((await app.request(`${BASE}/cats/${randomUUID()}`, { headers: { cookie } })).status).toBe(404);
    expect(Sentry.captureEvent).not.toHaveBeenCalled();
  });
});
