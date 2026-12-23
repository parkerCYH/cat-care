import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import app from "../../app.js";
import * as catRepo from "./repository.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const sentry = await vi.hoisted(async () => {
  const { createServer } = await import("node:http");
  const state = {
    received: 0,
    mode: "ok" as "ok" | "hang" | "error",
    port: 0,
    server: undefined as unknown as ReturnType<typeof createServer>,
  };
  state.server = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      state.received += 1;
      if (state.mode === "ok") res.writeHead(200).end("{}");
      if (state.mode === "error") res.writeHead(500).end("down");
    });
  });
  await new Promise<void>((resolve) => state.server.listen(0, "127.0.0.1", resolve));
  state.port = (state.server.address() as { port: number }).port;
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${state.port}/1`;
  return state;
});

let cookie: string;

async function expectUnchangedFailure() {
  vi.spyOn(catRepo, "createCat").mockRejectedValueOnce(new Error("boom"));
  const started = Date.now();
  const res = await app.request("/api/v1/cat-care/cats", {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "cat" }),
  });
  expect(res.status).toBe(500);
  expect(await res.json()).toEqual({ error: "internal_server_error", message: "An unexpected error occurred" });
  expect(Date.now() - started).toBeLessThan(1500);
}

describe("送出錯誤紀錄不影響回應", () => {
  beforeAll(async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    cookie = (await newCatCarePlayer()).cookie;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanupCatCarePlayers();
    sentry.server.closeAllConnections();
    await new Promise((resolve) => sentry.server.close(resolve));
  });

  it.each(["hang", "error"] as const)("Sentry %s 時回應不變、不等", async (mode) => {
    sentry.mode = mode;
    const before = sentry.received;
    await expectUnchangedFailure();
    await vi.waitFor(() => expect(sentry.received).toBeGreaterThan(before), { timeout: 5000 });
  });

  it("Sentry 連不上時回應不變、不等", async () => {
    sentry.server.closeAllConnections();
    await new Promise((resolve) => sentry.server.close(resolve));
    onTestFinished(async () => {
      await new Promise<void>((resolve) => sentry.server.listen(sentry.port, "127.0.0.1", resolve));
    });
    await expectUnchangedFailure();
  });
});
