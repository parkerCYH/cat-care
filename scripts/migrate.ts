import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { assertLocalCatCareDatabase } from "../server/shared/local-database-guard.js";

const url = process.env.DATABASE_URL ?? "postgres://cat_care:cat_care@localhost:5435/cat_care";
assertLocalCatCareDatabase(url);
const client = new Client({ connectionString: url });
await client.connect();
try {
  await migrate(drizzle(client), { migrationsFolder: resolve(import.meta.dirname, "../drizzle") });
} finally {
  await client.end();
}
