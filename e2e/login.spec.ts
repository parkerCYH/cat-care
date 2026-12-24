import { test, expect } from './support/fixtures';
import { PREVIEW_URL } from './support/local-api';

test.describe('登入頁', () => {
  test('開發模式只有 Google 登入,沒有帳號與密碼欄位', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
  });

  test('build 出來的版本也只有 Google 登入', async ({ page }) => {
    await page.goto(`${PREVIEW_URL}/login`);

    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.getByText('開發環境')).toHaveCount(0);
  });

  test('帶入登入狀態後訪問登入後頁面不被導回登入頁', async ({ signedInPage: page }) => {
    await page.goto('/weight/new');

    await expect(page).toHaveURL(/\/weight\/new/);
    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toHaveCount(0);
  });

  test('從登入服務按上一頁由快取還原登入頁,登入按鈕可以再按', async ({ page }) => {
    await page.route('**/api/v1/cat-care/auth/service', (route) => route.fulfill({ json: { reachable: true } }));
    await page.route('**/api/v1/cat-care/auth/sign-in/social', (route) =>
      route.fulfill({ json: { url: '/e2e-stay-on-page' } }),
    );
    await page.route('**/e2e-stay-on-page', (route) => route.fulfill({ status: 204 }));
    await page.goto('/login');
    const button = page.getByRole('button', { name: '使用 Google 登入' });

    const leaving = page.waitForRequest('**/e2e-stay-on-page');
    await button.click();
    await leaving;
    await expect(button).toBeDisabled();

    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

    await expect(button).toBeEnabled();
  });
});
