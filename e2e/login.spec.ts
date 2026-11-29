import { test, expect, loginThroughForm } from './support/fixtures';
import { API_URL, PREVIEW_URL } from './support/local-api';

test.describe('House Player 登入表單', () => {
  test('登入成功後離開登入頁並記住登入狀態', async ({ page, housePlayer }) => {
    await page.goto('/login');
    await loginThroughForm(page, housePlayer);

    await expect(page).not.toHaveURL(/\/login/);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('cat-care-auth')))
      .toContain('refreshToken');
  });

  test('密碼錯誤時在表單顯示錯誤', async ({ page, housePlayer }) => {
    await page.goto('/login');
    await loginThroughForm(page, { email: housePlayer.email, password: 'wrong-password' });

    await expect(page.getByRole('alert')).toHaveText('帳號或密碼錯誤');
    await expect(page).toHaveURL(/\/login/);
  });

  test('帳號不存在時顯示一樣的錯誤', async ({ page, housePlayer }) => {
    await page.goto('/login');
    await loginThroughForm(page, {
      email: `missing-${housePlayer.email}`,
      password: housePlayer.password,
    });

    await expect(page.getByRole('alert')).toHaveText('帳號或密碼錯誤');
  });

  test('登入後回到原本要去的頁面', async ({ page, housePlayer }) => {
    await page.goto('/weight/new');
    await expect(page).toHaveURL(/\/login/);

    await loginThroughForm(page, housePlayer);

    await expect(page).toHaveURL(/\/weight\/new/);
  });

  test('dev 模式看得到表單,Google 按鈕仍連到原本的位置', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('form', { name: 'House Player 登入' })).toBeVisible();
    await expect(page.getByRole('link', { name: '使用 Google 登入' })).toHaveAttribute(
      'href',
      `${new URL(API_URL).origin}/api/v1/auth/google`,
    );
  });

  test('build 出來的版本看不到表單,Google 按鈕還在', async ({ page }) => {
    await page.goto(`${PREVIEW_URL}/login`);

    await expect(page.getByRole('link', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.getByRole('form', { name: 'House Player 登入' })).toHaveCount(0);
    await expect(page.getByText('開發環境')).toHaveCount(0);
  });
});
