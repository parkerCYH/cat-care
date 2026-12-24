import { applyMigrationsAndReport } from "./apply-migrations.js";

const environment = process.env.VERCEL_ENV;
const url = process.env.DATABASE_URL;

if (environment !== "production") {
  console.log(`跳過 migration:VERCEL_ENV 是 ${environment || "未設定"},不是 production`);
} else if (!url) {
  console.error("migration 失敗:沒有設定 DATABASE_URL");
  process.exitCode = 1;
} else {
  await applyMigrationsAndReport(url);
}
