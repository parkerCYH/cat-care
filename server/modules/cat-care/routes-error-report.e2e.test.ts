import * as Sentry from "@sentry/node";
import { afterAll, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

vi.mock("@sentry/node", () => ({ init: vi.fn(), captureEvent: vi.fn(), flush: vi.fn(async () => true) }));
vi.mock("../../shared/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../shared/env.js")>();
  return { env: { ...actual.env, SENTRY_DSN: "https://key@example.invalid/1" } };
});

describe("error report", () => {
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanupCatCarePlayers();
  });

  it("tags the app and leaves out what the user typed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { cookie } = await newCatCarePlayer();
    const res = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "secret-user-text\u0000" }),
    });
    expect(res.status).toBe(500);
    const event = vi.mocked(Sentry.captureEvent).mock.calls[0]![0];
    expect(event.tags).toMatchObject({ app: "cat-care", route: "/api/v1/cat-care/cats" });
    expect(JSON.stringify(event)).not.toContain("secret-user-text");
  });
});
