import * as Sentry from "@sentry/node";
import { afterAll, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import * as catRepo from "./repository.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

describe("沒設 SENTRY_DSN", () => {
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanupCatCarePlayers();
  });

  it("500 照常回應,不啟動 Sentry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { cookie } = await newCatCarePlayer();
    vi.spyOn(catRepo, "createCat").mockRejectedValueOnce(new Error("boom"));
    const res = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "cat" }),
    });

    expect(env.SENTRY_DSN).toBeUndefined();
    expect(res.status).toBe(500);
    expect(Sentry.getClient()).toBeUndefined();
  });
});
