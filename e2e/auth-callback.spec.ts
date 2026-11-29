import { test, expect } from './support/fixtures';

test.describe('登入回呼頁', () => {
  test('有效的 token 登入成功並離開回呼頁', async ({ page, session }) => {
    await page.goto(
      `/auth/callback?accessToken=${session.accessToken}&refreshToken=${session.refreshToken}`,
    );

    await expect(page).not.toHaveURL(/\/auth\/callback/);
    await expect(page.getByText('登入失敗或已取消')).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('cat-care-auth')))
      .toContain(session.refreshToken);
  });

  test('缺 token 顯示登入失敗', async ({ page }) => {
    await page.goto('/auth/callback');

    await expect(page.getByText('登入失敗或已取消')).toBeVisible();
  });

  test('只有 accessToken 沒有 refreshToken 顯示登入失敗', async ({ page, session }) => {
    await page.goto(`/auth/callback?accessToken=${session.accessToken}`);

    await expect(page.getByText('登入失敗或已取消')).toBeVisible();
  });

  test('有 error 時顯示登入失敗', async ({ page }) => {
    await page.goto('/auth/callback?error=access_denied');

    await expect(page.getByText('登入失敗或已取消')).toBeVisible();
    await expect(page.getByRole('link', { name: '重新登入' })).toHaveAttribute('href', '/login');
  });

  test('已登入狀態可以重用,不用再走表單', async ({ signedInPage }) => {
    await signedInPage.goto('/');

    await expect(signedInPage).not.toHaveURL(/\/login/);
  });
});
