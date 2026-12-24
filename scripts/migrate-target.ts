import { applyMigrationsAndReport } from "./apply-migrations.js";

const url = process.env.MIGRATE_TARGET_DATABASE_URL;

if (!url) {
  console.error("拒絕執行:沒有設定 MIGRATE_TARGET_DATABASE_URL");
  process.exitCode = 1;
} else {
  await applyMigrationsAndReport(url);
}
