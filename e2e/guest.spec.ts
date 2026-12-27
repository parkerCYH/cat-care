import { test, expect } from '@playwright/test';

test('沒登入打開訪客版看得到示範貓與歷史紀錄,不打任何 API', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });

  await page.goto('/demo');
  await expect(page.getByText('示範模式,紀錄只存在這個瀏覽器')).toBeVisible();

  await page.getByRole('button', { name: '開啟選單' }).click();
  await expect(page.getByRole('button', { name: '登出' })).toHaveCount(0);
  await page.getByRole('link', { name: '歷史紀錄' }).click();
  await expect(page).toHaveURL(/\/demo\/history/);

  await page.reload();
  await expect(page.getByRole('link', { name: '回到登入' })).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test('登入頁不載入訪客版的檔', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(new URL(request.url()).pathname));

  await page.goto('/login');
  await expect(page.getByRole('button', { name: /Google/ })).toBeVisible();
  expect(scripts.filter((path) => path.includes('/guest/'))).toEqual([]);
});
