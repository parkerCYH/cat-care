import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(ROOT, ".vercel", "output");
const VERCEL_BIN = process.env.VERCEL_BIN;
const skip = VERCEL_BIN || existsSync(join(OUTPUT, "config.json")) ? false : "先跑 vercel build";

const isStaticFile = (path) => {
  const file = join(OUTPUT, "static", path);
  return existsSync(file) && statSync(file).isFile();
};

function destinationOf(path) {
  if (isStaticFile(path)) return path;
  const { routes } = JSON.parse(readFileSync(join(OUTPUT, "config.json"), "utf8"));
  const beforeFallbacks = routes.slice(0, routes.findIndex((route) => route.handle === "error"));
  return beforeFallbacks.find((route) => route.src && new RegExp(route.src).test(path))?.dest;
}

test("vercel build 的輸出沒有型別錯誤", { skip: VERCEL_BIN ? false : "設 VERCEL_BIN 才會實際建置" }, () => {
  const build = spawnSync(VERCEL_BIN, ["build", "--yes"], {
    cwd: ROOT,
    env: { ...process.env, VERCEL_TELEMETRY_DISABLED: "1" },
    encoding: "utf8",
  });

  assert.equal(build.status, 0, build.stderr);
  assert.doesNotMatch(`${build.stdout}${build.stderr}`, /error TS/);
});

test("/api/ 的網址導到後端,其他網址導到畫面", { skip }, () => {
  for (const path of ["/api/v1/cat-care/cats", "/api/v1/cat-care/health", "/api/v1/cat-care/auth/callback/parker"]) {
    assert.equal(destinationOf(path), "/api", path);
  }
  for (const path of ["/", "/cats/abc", "/login/callback", "/apiary"]) {
    assert.equal(destinationOf(path), "/index.html", path);
  }
  assert.equal(destinationOf("/manifest.webmanifest"), "/manifest.webmanifest");
});

test("建出來的 function 收得到原本的路徑", { skip }, async () => {
  process.env.DATABASE_URL ??= "postgres://cat_care:cat_care@localhost:5435/cat_care";
  process.env.BETTER_AUTH_SECRET ??= "test-secret-0123456789abcdef0123456789";
  const handler = await import(pathToFileURL(join(OUTPUT, "functions", "api", "index.func", "api", "index.js")).href);
  const get = (path) => handler.GET(new Request(`http://localhost${path}`));

  assert.equal((await get("/api/v1/cat-care/health")).status, 200);
  assert.equal((await get("/api/v1/cat-care/cats")).status, 401);
});
