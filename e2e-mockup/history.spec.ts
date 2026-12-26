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
  await expect(rows(page)).toHaveCount(8);
  await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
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

for (const [variant, role, name] of [
  ['a', 'switch', '只看異常'],
  ['b', 'button', '只看異常'],
] as const) {
  test(`版面 ${variant} 打開只看異常後只剩異常排便`, async ({ page }) => {
    await page.goto(`/history?type=bowel&variant=${variant}`);
    await expect(rows(page)).toHaveCount(5);
    await page.getByRole(role, { name }).click();
    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).locator('.text-red-600')).toHaveCount(3);
  });

  test(`版面 ${variant} 篩選後沒有資料時有說明`, async ({ page }) => {
    await page.goto(`/history?type=bowel&variant=${variant}&scenario=clean`);
    await expect(rows(page)).toHaveCount(2);
    await page.getByRole(role, { name }).click();
    await expect(page.getByText('沒有異常的排便紀錄')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  });
}

test('版面 a 的開關有套到樣式', async ({ page }) => {
  await page.goto('/history?type=bowel&variant=a');
  const track = page.getByRole('switch', { name: '只看異常' }).locator('span').first();
  await expect(track).toHaveCSS('width', '44px');
  await expect(track).toHaveCSS('padding', '2px');
  await expect(track).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
});

test('沒有假資料的請求顯示是哪一支', async ({ page }) => {
  await page.goto('/history');
  await expect(page.getByRole('heading', { name: '歷史紀錄' })).toBeVisible();
  const status = await page.evaluate(
    async () => (await fetch('/api/v1/cat-care/cats/mockup-cat/players')).status,
  );
  expect(status).toBe(501);
  await expect(page.getByRole('alert')).toContainText(
    '沒有假資料: GET /api/v1/cat-care/cats/mockup-cat/players',
  );
});
