import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const url = process.env.MIGRATE_TARGET_DATABASE_URL;

if (!url) {
  console.error("拒絕執行:沒有設定 MIGRATE_TARGET_DATABASE_URL");
  process.exitCode = 1;
} else {
  try {
    const client = new Client({ connectionString: url });
    await client.connect();
    try {
      await migrate(drizzle(client), { migrationsFolder: resolve(import.meta.dirname, "../drizzle") });
    } finally {
      await client.end();
    }
    console.log("migration 完成");
  } catch (error) {
    const { code, cause } = error as { code?: unknown; cause?: { code?: unknown } };
    console.error(`migration 失敗。錯誤代碼 ${String(cause?.code ?? code ?? "不明")}`);
    process.exitCode = 1;
  }
}
