import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool } from "pg";
import { env } from "./env.js";

class UnconfiguredClient extends Client {
  override connect(): Promise<Client>;
  override connect(callback: (error: Error) => void): void;
  override connect(callback?: (error: Error) => void): Promise<Client> | void {
    const error = new Error("DATABASE_URL is not set");
    if (!callback) return Promise.reject(error);
    process.nextTick(callback, error);
  }
}

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  idleTimeoutMillis: 5000,
  ...(env.DATABASE_URL ? {} : { Client: UnconfiguredClient }),
});

attachDatabasePool(pool);

export const db = drizzle(pool);
