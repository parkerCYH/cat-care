import { z } from "zod";

const optional = z.preprocess((value) => (value === "" ? undefined : value), z.string().optional());

export const env = z
  .object({
    DATABASE_URL: optional,
    APP_URL: optional,
    BETTER_AUTH_SECRET: optional,
    PARKER_AUTH_URL: optional,
    PARKER_CLIENT_ID: optional,
    PARKER_CLIENT_SECRET: optional,
    TEST_ACCOUNTS_ENABLED: optional,
    SENTRY_DSN: optional,
    VERCEL_GIT_COMMIT_SHA: optional,
    VERCEL_ENV: optional,
    NODE_ENV: optional,
    AI_PROVIDER: optional,
    AI_GATEWAY_MODEL: optional,
    AI_GOOGLE_MODEL: optional,
    GOOGLE_GENERATIVE_AI_API_KEY: optional,
  })
  .parse(process.env);
