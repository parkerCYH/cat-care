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
  expect(scripts.filter((path) => /\/guest[-./]/.test(path))).toEqual([]);
});

test('訪客按邀請、轉移、退出都顯示登入後才能用', async ({ page }) => {
  await page.goto('/demo/cats');
  await page.locator('a[href^="/demo/cats/"]:not([href$="/new"])').first().click();
  const dialog = page.getByRole('dialog', { name: '登入後才能用' });

  for (const trigger of [
    page.getByRole('link', { name: '+ 邀請' }),
    page.getByRole('button', { name: '退出', exact: true }),
  ]) {
    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '知道了' }).click();
    await expect(dialog).toHaveCount(0);
  }

  await page.getByRole('link', { name: '編輯基本資料' }).click();
  await page.getByRole('link', { name: '轉移' }).click();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/edit$/);
});

test('訪客刪掉示範貓後能從系統設定恢復', async ({ page }) => {
  await page.goto('/demo/cats');
  const cats = page.locator('a[href^="/demo/cats/"]:not([href$="/new"])');
  await expect(cats.first()).toBeVisible();
  const originalCount = await cats.count();

  await cats.first().click();
  await page.getByRole('button', { name: '刪除這隻貓咪' }).click();
  await page.getByRole('button', { name: '確定刪除' }).click();
  await expect(cats).toHaveCount(originalCount - 1);

  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('button', { name: '系統設定' }).click();
  await page.getByRole('button', { name: '恢復成原本的示範資料' }).click();
  await page.getByRole('button', { name: '確定' }).click();
  await page.getByRole('button', { name: '關閉', exact: true }).click();
  await expect(cats).toHaveCount(originalCount);
});

test('訪客版的程式載入失敗時顯示錯誤畫面,不打任何 API', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  await page.route('**/src/guest/guest.ts*', (route) => route.abort());
  await page.goto('/demo');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: /重新整理|Reload/ })).toBeVisible();
  expect(apiRequests).toEqual([]);
});
