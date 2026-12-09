import { defineConfig } from '@playwright/test';
import { API_URL, PREVIEW_URL, WEB_URL, assertLocalApiUrl } from './e2e/support/local-api';

const apiUrl = assertLocalApiUrl(API_URL);
const webUrl = new URL(WEB_URL);
const previewUrl = new URL(PREVIEW_URL);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  globalSetup: './e2e/global-setup.ts',
  outputDir: './test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: webUrl.origin,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'pnpm exec tsx --env-file=.env src/index.ts',
      cwd: '../parker-api',
      url: `${apiUrl.origin}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: apiUrl.port,
        BETTER_AUTH_SECRET: 'e2e-fake-better-auth-secret-not-real-0000',
        BETTER_AUTH_URL: apiUrl.origin,
        HOUSE_PLAYER_ENABLED: 'true',
        EVE_DOUBLE_ENABLED: 'true',
        EVE_TO_PARKER_KEY: 'e2e-fake-eve-to-parker-key-not-real',
        PARKER_API_BASE_URL: apiUrl.origin,
        AUTH_APP_DOMAINS: JSON.stringify({
          [webUrl.host]: { app: 'catCare', redirectUrl: `${webUrl.origin}/auth/callback` },
          [previewUrl.host]: { app: 'catCare', redirectUrl: `${previewUrl.origin}/auth/callback` },
        }),
      },
    },
    {
      command: `npx vite --port ${webUrl.port} --strictPort`,
      url: webUrl.origin,
      reuseExistingServer: false,
      env: { VITE_API_BASE_URL: apiUrl.origin },
    },
    {
      command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${previewUrl.port} --strictPort`,
      url: previewUrl.origin,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { VITE_API_BASE_URL: apiUrl.origin },
    },
  ],
});
