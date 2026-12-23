import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const REFUSED = [
  ["postgres://weather:weather@db.example.invalid:5432/cat_care", 'host "db.example.invalid" is not a local host'],
  ["postgres://weather:weather@localhost:5435/parker_api", 'database "parker_api" is not "cat_care"'],
] as const;

function runScript(databaseUrl: string, script: string) {
  const result = spawnSync("npm", ["run", script], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
    timeout: 60_000,
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("database guard wiring", () => {
  it.each(REFUSED)("test:api refuses to run against %s", (databaseUrl, reason) => {
    const { status, output } = runScript(databaseUrl, "test:api");
    expect(status).not.toBe(0);
    expect(output).toContain(reason);
    expect(output).not.toMatch(/Tests\s+\d+ passed/);
  });

  it.each(REFUSED)("db:migrate refuses to run against %s", (databaseUrl, reason) => {
    const { status, output } = runScript(databaseUrl, "db:migrate");
    expect(status).not.toBe(0);
    expect(output).toContain(reason);
  });
});
