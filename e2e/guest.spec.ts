import { test, expect } from '@playwright/test';
import { collectApiRequests } from './support/api-requests';

test('沒登入打開訪客版看得到示範貓與歷史紀錄,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);

  await page.goto('/demo');
  await expect(page.getByText('示範模式,紀錄只存在這個瀏覽器')).toBeVisible();
  await expect(page.getByText('麻糬').first()).toBeVisible();

  await page.getByRole('button', { name: '開啟選單' }).click();
  await expect(page.getByRole('button', { name: '登出' })).toHaveCount(0);
  await page.getByRole('link', { name: '歷史紀錄' }).click();
  await expect(page).toHaveURL(/\/demo\/history/);
  const seedRecord = page.locator('main a[href="/demo/bowel/demo-bowel-1"]');
  await expect(seedRecord).toBeVisible();

  await page.reload();
  await expect(seedRecord).toBeVisible();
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

test('訪客按邀請、轉移、退出都顯示登入後才能用,照護者與晶片登記人不變', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/cats');
  await page.locator('a[href^="/demo/cats/"]:not([href$="/new"])').first().click();
  const dialog = page.getByRole('dialog', { name: '登入後才能用' });
  const detail = page.locator('main');
  await expect(detail).toContainText('訪客');
  await expect(detail).toContainText('晶片登記人');
  const before = await detail.innerText();

  for (const trigger of [
    page.getByRole('link', { name: '+ 邀請' }),
    page.getByRole('button', { name: '退出', exact: true }),
  ]) {
    await trigger.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '知道了' }).click();
    await expect(dialog).toHaveCount(0);
    await expect.poll(() => detail.innerText()).toBe(before);
  }

  const detailUrl = page.url();
  await page.getByRole('link', { name: '編輯基本資料' }).click();
  await page.getByRole('link', { name: '轉移' }).click();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\/edit$/);

  await page.goto(detailUrl);
  await expect.poll(() => detail.innerText()).toBe(before);
  expect(apiRequests).toEqual([]);
});

test('訪客改過、刪過資料後,能從系統設定恢復成原本的示範資料', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  const cats = page.locator('a[href^="/demo/cats/"]:not([href$="/new"])');
  const weightRow = page.locator('main a[href="/demo/weight/demo-weight-1"]');
  const bowelRow = page.locator('main a[href="/demo/bowel/demo-bowel-2"]');

  await page.goto('/demo/weight/demo-weight-1');
  await page.getByRole('link', { name: '編輯' }).click();
  await page.locator('#weightKg').fill('4.91');
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).not.toHaveURL(/\/edit$/);
  await page.goto('/demo/history?type=weight');
  await expect(weightRow).toContainText('4.91');

  await page.goto('/demo/bowel/demo-bowel-2');
  await page.getByRole('button', { name: '刪除' }).click();
  await page.getByRole('button', { name: '刪除' }).last().click();
  await expect(page).toHaveURL(/\/demo\/history/);
  await expect(bowelRow).toHaveCount(0);

  await page.goto('/demo/cats');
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
  await cats.first().click();
  await expect(page.locator('main')).toContainText('麻糬');
  await expect(page.locator('main')).toContainText('示範資料:愛喝水龍頭的水');

  await page.goto('/demo/history?type=weight');
  await expect(weightRow).toContainText('4.2');
  await expect(weightRow).not.toContainText('4.91');
  await page.goto('/demo/history?type=bowel');
  await expect(bowelRow).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test('訪客版的程式載入失敗時顯示錯誤畫面,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.route('**/src/guest/guest.ts*', (route) => route.abort());
  await page.goto('/demo');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: /重新整理|Reload/ })).toBeVisible();
  expect(apiRequests).toEqual([]);
});
