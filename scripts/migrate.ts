import { assertLocalCatCareDatabase } from "../server/shared/local-database-guard.js";
import { applyMigrations } from "./apply-migrations.js";

const url = process.env.DATABASE_URL ?? "postgres://cat_care:cat_care@localhost:5435/cat_care";
assertLocalCatCareDatabase(url);
await applyMigrations(url);
