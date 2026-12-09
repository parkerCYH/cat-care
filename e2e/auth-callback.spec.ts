import { test, expect, createLoginCode } from './support/fixtures';
import { API_URL } from './support/local-api';

const ERROR_CASES = [
  ['access_denied', '你取消了 Google 登入'],
  ['google_auth_failed', 'Google 登入失敗,請再試一次'],
  ['forbidden_app', '這個帳號沒有 cat-care 的使用權限'],
] as const;

test.describe('登入回呼頁', () => {
  test('有效的一次性 code 登入成功,網址不留 code 與 token', async ({ page }) => {
    const { code, cleanup } = await createLoginCode();
    try {
      await page.goto(`/auth/callback?code=${code}`);

      await expect(page).not.toHaveURL(/\/auth\/callback/);
      await expect(page).not.toHaveURL(/code=|token=/);
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('cat-care-auth')))
        .toContain('sessionToken');
    } finally {
      await cleanup();
    }
  });

  test('同一個 code 第二次使用顯示失效訊息', async ({ page, browser }) => {
    const { code, cleanup } = await createLoginCode();
    try {
      await page.goto(`/auth/callback?code=${code}`);
      await expect(page).not.toHaveURL(/\/auth\/callback/);

      const second = await browser.newPage();
      await second.goto(`http://localhost:${new URL(page.url()).port}/auth/callback?code=${code}`);
      await expect(second.getByRole('alert')).toHaveText('登入連結已失效或已使用過,請重新登入');
      await second.close();
    } finally {
      await cleanup();
    }
  });

  test('亂寫的 code 顯示失效訊息並可重新登入', async ({ page }) => {
    await page.goto('/auth/callback?code=not-a-real-code');

    await expect(page.getByRole('alert')).toHaveText('登入連結已失效或已使用過,請重新登入');
    await expect(page.getByRole('link', { name: '重新登入' })).toHaveAttribute('href', '/login');
    await expect(page).not.toHaveURL(/code=/);
  });

  test('缺 code 顯示登入失敗', async ({ page }) => {
    await page.goto('/auth/callback');

    await expect(page.getByRole('alert')).toHaveText('登入失敗,請重新登入');
  });

  for (const [error, message] of ERROR_CASES) {
    test(`?error=${error} 顯示對應訊息與重新登入入口`, async ({ page }) => {
      await page.goto(`/auth/callback?error=${error}`);

      await expect(page.getByRole('alert')).toHaveText(message);
      await expect(page.getByRole('link', { name: '重新登入' })).toHaveAttribute('href', '/login');
      await expect(page).not.toHaveURL(/error=/);
    });
  }

  test('已登入狀態可以重用,不用再走表單', async ({ signedInPage }) => {
    await signedInPage.goto('/');

    await expect(signedInPage).not.toHaveURL(/\/login/);
  });
});

test.describe('登入後的 session', () => {
  test('House Player 登入後首頁看得到自己的貓', async ({ page, housePlayer, session }) => {
    const { createCat } = await import('./support/api');
    await createCat(session, '首頁的貓');
    await page.goto('/login');
    await page.getByLabel('帳號').fill(housePlayer.email);
    await page.getByLabel('密碼').fill(housePlayer.password);
    await page.getByRole('button', { name: '測試身份登入' }).click();

    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByText('首頁的貓').first()).toBeVisible();
  });

  test('登出後進受保護頁回登入頁,舊 token 打 API 回 401', async ({ signedInPage: page, session }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('button', { name: '登出' }).click();

    await expect(page).toHaveURL(/\/login/);
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/);

    await expect
      .poll(async () => {
        const response = await fetch(`${new URL(API_URL).origin}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${session.sessionToken}` },
        });
        return response.status;
      })
      .toBe(401);
  });

  test('任何 API 回 401 就清掉登入狀態並回登入頁', async ({ signedInPage: page }) => {
    await page.route('**/api/v1/cat-care/cats**', (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"unauthorized"}' }),
    );
    await page.goto('/');

    await expect(page).toHaveURL(/\/login/);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('cat-care-auth')))
      .not.toContain('sessionToken":"');
  });
});
