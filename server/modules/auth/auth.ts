import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";
import { pool } from "../../shared/db.js";
import { describeError, exceptionChain } from "../../shared/error-scrub.js";
import { env } from "../../shared/env.js";
import { PROVIDER_ID, upsertPlayerWithAccount, type Profile } from "./player.js";
import { testAccounts } from "./test-accounts.js";

export const AUTH_BASE_PATH = "/api/v1/cat-care/auth";
const DAY_SECONDS = 86400;

export const parkerAuthUrl = () => env.PARKER_AUTH_URL ?? "http://localhost:3002/api/v1/auth/better/oauth2";

const discardTokens = async () => ({
  data: { accessToken: null, refreshToken: null, idToken: null },
});

async function fetchProfile(accessToken: string | undefined): Promise<Profile | null> {
  const response = await fetch(`${parkerAuthUrl()}/userinfo`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  return response.ok ? ((await response.json()) as Profile) : null;
}

export const auth = betterAuth({
  baseURL: env.APP_URL ?? "http://localhost:5173",
  basePath: AUTH_BASE_PATH,
  secret: env.BETTER_AUTH_SECRET,
  database: pool,
  user: { modelName: "auth.players" },
  session: { modelName: "auth.sessions", expiresIn: 30 * DAY_SECONDS, updateAge: DAY_SECONDS },
  account: { modelName: "auth.accounts", updateAccountOnSignIn: false },
  verification: { modelName: "auth.verifications" },
  databaseHooks: {
    account: { create: { before: discardTokens }, update: { before: discardTokens } },
  },
  onAPIError: { errorURL: "/login/callback", throw: true },
  logger: {
    log: (_level, message, ...details) => {
      const errors = details.filter((detail) => detail instanceof Error).map(exceptionChain);
      console.error(describeError(new Error(message)), JSON.stringify(errors));
    },
  },
  telemetry: { enabled: false },
  plugins: [
    genericOAuth({
      config: [
        {
          providerId: PROVIDER_ID,
          clientId: env.PARKER_CLIENT_ID ?? "cat-care-local",
          clientSecret: env.PARKER_CLIENT_SECRET,
          authorizationUrl: `${parkerAuthUrl()}/authorize`,
          tokenUrl: `${parkerAuthUrl()}/token`,
          scopes: ["openid", "profile", "email"],
          pkce: true,
          overrideUserInfo: true,
          accountSubject: ({ profile }) => String(profile.sub),
          getUserInfo: async (tokens) => {
            const profile = await fetchProfile(tokens.accessToken);
            if (!profile) return null;
            await upsertPlayerWithAccount(profile);
            return {
              id: profile.sub,
              sub: profile.sub,
              email: profile.email,
              name: profile.name,
              image: profile.picture ?? undefined,
              emailVerified: true,
            };
          },
        },
      ],
    }),
    testAccounts,
  ],
});
