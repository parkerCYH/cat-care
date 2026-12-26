import { defineConfig } from '@playwright/test';

const URL = 'http://localhost:5190';

export default defineConfig({
  testDir: './e2e-mockup',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  outputDir: './test-results/mockup',
  reporter: [['list']],
  use: { baseURL: URL, locale: 'zh-TW', viewport: { width: 390, height: 844 }, trace: 'retain-on-failure' },
  expect: { timeout: 15_000 },
  webServer: {
    command: 'npx vite --mode mockup --port 5190 --strictPort',
    url: URL,
    reuseExistingServer: false,
  },
});
