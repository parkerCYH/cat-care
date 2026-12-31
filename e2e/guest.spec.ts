import { test, expect } from '@playwright/test';

test('登入頁不載入訪客版的檔', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(new URL(request.url()).pathname));

  await page.goto('/login');
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
  expect(scripts.filter((path) => /\/guest[-./]/.test(path))).toEqual([]);
});
