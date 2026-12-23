import { randomUUID } from "node:crypto";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { env } from "../../shared/env.js";
import { assertLocalCatCareDatabase } from "../../shared/local-database-guard.js";
import { upsertPlayer } from "./player.js";

function testAccountsAllowed() {
  if (env.TEST_ACCOUNTS_ENABLED !== "true" || env.VERCEL_ENV === "production") return false;
  try {
    assertLocalCatCareDatabase(env.DATABASE_URL);
    return true;
  } catch {
    return false;
  }
}

export const testAccounts = {
  id: "test-accounts",
  endpoints: {
    createTestAccount: createAuthEndpoint("/test-accounts", { method: "POST" }, async (ctx) => {
      if (!testAccountsAllowed()) throw new APIError("NOT_FOUND");
      const id = randomUUID();
      await upsertPlayer({ sub: id, email: `test-${id}@example.test`, name: "測試帳號" });
      const user = await ctx.context.internalAdapter.findUserById(id);
      const session = await ctx.context.internalAdapter.createSession(id);
      await setSessionCookie(ctx, { session, user: user! });
      return ctx.json({ id });
    }),
  },
} satisfies BetterAuthPlugin;
