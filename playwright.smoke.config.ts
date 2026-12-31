import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e-smoke',
  fullyParallel: true,
  workers: 3,
  outputDir: './test-results-smoke',
  reporter: [['list']],
  use: {
    baseURL: process.env.SMOKE_CAT_CARE_URL ?? 'https://cat-care-hazel.vercel.app',
    locale: 'zh-TW',
  },
});
