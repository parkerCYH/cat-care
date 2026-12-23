import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("DATABASE_URL 沒設", () => {
  it("query 與 connect 都明確報錯", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.resetModules();
    const { pool } = await import("./db.js");
    await expect(pool.query("select 1")).rejects.toThrow("DATABASE_URL is not set");
    await expect(pool.connect()).rejects.toThrow("DATABASE_URL is not set");
  });
});
