import { test, expect } from './support/fixtures';
import { API_URL, PREVIEW_URL } from './support/local-api';

test.describe('登入頁', () => {
  test('開發模式只有 Google 登入,沒有帳號與密碼欄位', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('link', { name: '使用 Google 登入' })).toHaveAttribute(
      'href',
      `${new URL(API_URL).origin}/api/v1/auth/google`,
    );
    await expect(page.getByLabel('帳號')).toHaveCount(0);
    await expect(page.getByLabel('密碼')).toHaveCount(0);
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.getByRole('form')).toHaveCount(0);
  });

  test('build 出來的版本也只有 Google 登入', async ({ page }) => {
    await page.goto(`${PREVIEW_URL}/login`);

    await expect(page.getByRole('link', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.getByText('開發環境')).toHaveCount(0);
  });

  test('帶入登入狀態後訪問登入後頁面不被導回登入頁', async ({ signedInPage: page }) => {
    await page.goto('/weight/new');

    await expect(page).toHaveURL(/\/weight\/new/);
  });
});
