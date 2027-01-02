import { expect, test, type Page } from '@playwright/test';

const rows = (page: Page) => page.locator('section li');

test('首頁與歷史頁不用後端與登入就打得開', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('看全部歷史')).toBeVisible();
  await expect(page.getByText(/^Mockup/)).toBeVisible();
  await page.getByText('看全部歷史').click();
  await expect(page.getByRole('heading', { name: '歷史紀錄' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('正常情境列出紀錄', async ({ page }) => {
  await page.goto('/history?scenario=normal');
  await expect(async () => {
    await rows(page).last().scrollIntoViewIfNeeded();
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(rows(page)).toHaveCount(15);
});

for (const [scenario, text] of [
  ['empty', '還沒有任何紀錄'],
  ['error', '載入失敗'],
  ['loading', '載入中…'],
] as const) {
  test(`${scenario} 情境顯示「${text}」`, async ({ page }) => {
    await page.goto(`/history?scenario=${scenario}`);
    await expect(page.getByText(text)).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  });
}

test('篩選排便列出全部排便紀錄,沒有多出控制項', async ({ page }) => {
  await page.goto('/history?type=bowel');
  await expect(rows(page)).toHaveCount(5);
  await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /異常|全部排便/ })).toHaveCount(0);
});

test('沒有假資料的請求顯示是哪一支', async ({ page }) => {
  await page.goto('/history');
  await expect(page.getByRole('heading', { name: '歷史紀錄' })).toBeVisible();
  const status = await page.evaluate(
    async () => (await fetch('/api/v1/cat-care/cats/demo-cat/players')).status,
  );
  expect(status).toBe(501);
  await expect(page.getByRole('alert')).toContainText(
    '沒有假資料: GET /api/v1/cat-care/cats/demo-cat/players',
  );
});
