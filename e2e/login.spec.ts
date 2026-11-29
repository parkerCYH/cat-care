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

  for (const [name, status, message] of [
    ['404 沒開 House Player', 404, 'parker-api 沒有開啟 House Player'],
    ['403 沒有 app 權限', 403, '沒有 cat-care 的使用權限'],
    ['500 其他錯誤', 500, '登入失敗,請稍後再試'],
  ] as const) {
    test(`${name}時顯示對應訊息,不說密碼錯誤`, async ({ page }) => {
      await page.route('**/api/v1/auth/house-player/login', (route) =>
        route.fulfill({ status, contentType: 'application/json', body: '{}' }),
      );
      await page.goto('/login');
      await loginThroughForm(page, { email: 'stub@example.test', password: 'stub-password' });

      await expect(page.getByRole('alert')).toContainText(message);
      await expect(page.getByRole('alert')).not.toContainText('帳號或密碼錯誤');
    });
  }

  test('連不上時顯示連不上,不說密碼錯誤', async ({ page }) => {
    await page.route('**/api/v1/auth/house-player/login', (route) => route.abort('connectionrefused'));
    await page.goto('/login');
    await loginThroughForm(page, { email: 'stub@example.test', password: 'stub-password' });

    await expect(page.getByRole('alert')).toContainText('連不上登入服務');
    await expect(page.getByRole('alert')).not.toContainText('帳號或密碼錯誤');
  });

  test('開發環境文字兩側有線', async ({ page }) => {
    await page.goto('/login');

    const lines = page.getByTestId('dev-divider-line');
    await expect(lines).toHaveCount(2);
    for (const line of await lines.all()) {
      const box = await line.boundingBox();
      expect(box?.width).toBeGreaterThan(10);
      expect(box?.height).toBeGreaterThan(0);
    }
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
    await expect(page.getByTestId('dev-divider-line')).toHaveCount(0);
  });
});
