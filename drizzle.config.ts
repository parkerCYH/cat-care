import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./server/modules/*/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://cat_care:cat_care@localhost:5435/cat_care",
  },
});
