import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://cat_care:cat_care@localhost:5435/cat_care";
process.env.VITEST_DB_URL = databaseUrl;

export const buildTests = ["scripts/mockup-build-guard.test.ts", "scripts/version-json.test.ts"];

export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    test: {
        environment: "node",
        globalSetup: ["./vitest.global-setup.ts"],
        include: ["server/**/*.test.ts", "scripts/**/*.test.ts", "src/**/*.test.ts"],
        exclude: [...configDefaults.exclude, ...buildTests],
        testTimeout: 30_000,
        hookTimeout: 30_000,
        env: {
            DATABASE_URL: databaseUrl,
            KV_REST_API_URL: "",
            KV_REST_API_TOKEN: "",
            SENTRY_DSN: "",
            APP_URL: "http://localhost:5173",
            BETTER_AUTH_SECRET: "test-secret-0123456789abcdef0123456789",
            PARKER_AUTH_URL: "http://localhost:1/api/v1/auth/better/oauth2",
            AI_PROVIDER: "",
            TEST_ACCOUNTS_ENABLED: "",
            VERCEL_ENV: "",
            VERCEL_GIT_COMMIT_SHA: "test-commit-sha",
        },
    },
});
