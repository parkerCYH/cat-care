import { defineConfig } from '@playwright/test';
import {
  API_URL,
  DATABASE_URL,
  PREVIEW_API_URL,
  PREVIEW_URL,
  WEB_URL,
  assertLocalApiUrl,
} from './e2e/support/local-api';

const apiUrl = assertLocalApiUrl(API_URL);
const previewApiUrl = assertLocalApiUrl(PREVIEW_API_URL);
const webUrl = new URL(WEB_URL);
const previewUrl = new URL(PREVIEW_URL);

function apiServer(url: URL, appUrl: URL) {
  return {
    command: 'npx tsx e2e/support/api-server.ts',
    url: `${url.origin}/api/v1/cat-care/auth/ok`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      PORT: url.port,
      DATABASE_URL,
      APP_URL: appUrl.origin,
      BETTER_AUTH_SECRET: 'e2e-fake-better-auth-secret-not-real-0000',
      TEST_ACCOUNTS_ENABLED: 'true',
      PARKER_AUTH_URL: `http://localhost:${Number(url.port) + 1000}`,
    },
  };
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  globalTimeout: 600_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  outputDir: './test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: webUrl.origin,
    locale: 'zh-TW',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    apiServer(apiUrl, webUrl),
    apiServer(previewApiUrl, previewUrl),
    {
      command: `npx vite --port ${webUrl.port} --strictPort`,
      url: webUrl.origin,
      reuseExistingServer: false,
      env: { API_PROXY_TARGET: apiUrl.origin },
    },
    {
      command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${previewUrl.port} --strictPort`,
      url: previewUrl.origin,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { API_PROXY_TARGET: previewApiUrl.origin },
    },
  ],
});
