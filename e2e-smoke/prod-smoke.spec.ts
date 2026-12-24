import { test, expect } from '@playwright/test';

const API = '/api/v1/cat-care';
const EXPECTED_COMMIT = process.env.SMOKE_COMMIT;

test.describe('cat-care 後端', () => {
  for (const path of [`${API}/health`, '/version.json']) {
    test(`${path} 帶著上版的 commit`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const { commit } = await response.json();
      expect(commit).toMatch(/^[0-9a-f]{40}$/);
      if (EXPECTED_COMMIT) expect(commit.startsWith(EXPECTED_COMMIT)).toBe(true);
    });
  }

  test('連得到登入服務', async ({ request }) => {
    const response = await request.get(`${API}/auth/service`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ reachable: true });
  });

  test('開始登入時導向登入服務,帶著登記的 client 與導回網址', async ({ request, baseURL }) => {
    const { origin, protocol } = new URL(baseURL!);
    const response = await request.post(`${API}/auth/sign-in/social`, {
      headers: { origin },
      data: {
        provider: 'parker',
        callbackURL: '/login/callback',
        errorCallbackURL: '/login/callback',
      },
    });
    expect(response.status()).toBe(200);
    const target = new URL((await response.json()).url);
    expect(target.protocol).toBe(protocol);
    expect(target.origin).not.toBe(origin);
    expect(target.pathname).toMatch(/\/authorize$/);
    expect(target.searchParams.get('redirect_uri')).toBe(`${origin}${API}/auth/callback/parker`);
    expect(target.searchParams.get('client_id')).toBeTruthy();
    expect(target.searchParams.get('client_id')).not.toBe('cat-care-local');
  });

  test('沒登入時 get-session 是 null', async ({ request }) => {
    const response = await request.get(`${API}/auth/get-session`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toBeNull();
  });

  test('沒登入讀貓咪清單回 401', async ({ request }) => {
    expect((await request.get(`${API}/cats`)).status()).toBe(401);
  });

  test('亂填的 session cookie 與 bearer token 讀貓咪清單回 401', async ({ request }) => {
    const response = await request.get(`${API}/cats`, {
      headers: {
        authorization: 'Bearer smoke-bogus-token',
        cookie:
          'better-auth.session_token=smoke-bogus; __Secure-better-auth.session_token=smoke-bogus',
      },
    });
    expect(response.status()).toBe(401);
  });

  test('建測試帳號的路由是 404', async ({ request, baseURL }) => {
    const response = await request.post(`${API}/auth/test-accounts`, {
      headers: { origin: new URL(baseURL!).origin },
      data: {},
    });
    expect(response.status()).toBe(404);
  });
});

test.describe('cat-care 畫面', () => {
  test('沒登入開首頁會到登入頁,只有 Google 登入', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
  });

  test('導回頁帶 error=access_denied 顯示對應訊息', async ({ page }) => {
    await page.goto('/login/callback?error=access_denied');
    await expect(page.getByRole('alert')).toHaveText('你取消了 Google 登入');
    await expect(page.getByRole('link', { name: '重新登入' })).toBeVisible();
  });
});
