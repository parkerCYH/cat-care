import { test, expect } from '@playwright/test';

const API_URL = process.env.SMOKE_API_URL ?? 'https://parker-api.vercel.app';
const CAT_CARE_URL = process.env.SMOKE_CAT_CARE_URL ?? 'https://cat-care-hazel.vercel.app';
const JSON_HEADERS = { 'content-type': 'application/json' };

test.describe('parker-api 正式站', () => {
  test('/health 回 200 並帶 commit', async ({ request }) => {
    const res = await request.get(`${API_URL}/health`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.commit).toMatch(/^[0-9a-f]{40}$/);
    const expected = process.env.SMOKE_API_COMMIT;
    if (expected) expect(body.commit.startsWith(expected)).toBe(true);
  });

  test('從 cat-care 網域開始 Google 登入導向 Google', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/v1/auth/google`, {
      headers: { referer: `${CAT_CARE_URL}/login` },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(302);
    expect(res.headers()['location']).toMatch(/^https:\/\/accounts\.google\.com\//);
  });

  test('沒登記的網域開始 Google 登入回 400', async ({ request }) => {
    const res = await request.get(`${API_URL}/api/v1/auth/google`, {
      headers: { referer: 'https://unregistered.example.com/login' },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(400);
  });

  test('亂填的一次性 code 換不到 session token', async ({ request }) => {
    const res = await request.post(`${API_URL}/api/v1/auth/exchange`, {
      headers: JSON_HEADERS,
      data: { code: 'smoke-bogus-code' },
    });
    expect(res.status()).toBe(400);
    expect(await res.json()).not.toHaveProperty('sessionToken');
  });

  for (const path of ['/api/v1/auth/me', '/api/v1/cat-care/cats']) {
    test(`${path} 不帶 token 回 401`, async ({ request }) => {
      expect((await request.get(`${API_URL}${path}`)).status()).toBe(401);
    });
    test(`${path} 帶亂填 token 回 401`, async ({ request }) => {
      const res = await request.get(`${API_URL}${path}`, {
        headers: { authorization: 'Bearer smoke-bogus-token' },
      });
      expect(res.status()).toBe(401);
    });
  }

  for (const path of [
    '/api/v1/auth/house-player',
    '/api/v1/auth/house-player/delete',
    '/api/v1/admin/house-player',
    '/api/v1/admin/house-player/login-code',
    '/api/v1/admin/house-player/delete',
  ]) {
    test(`${path} 回 404`, async ({ request }) => {
      const res = await request.post(`${API_URL}${path}`, { headers: JSON_HEADERS, data: {} });
      expect(res.status()).toBe(404);
    });
  }
});

test.describe('cat-care 正式站', () => {
  test('登入頁回 200,有 Google 登入按鈕,沒有 House Player 表單', async ({ page }) => {
    const res = await page.goto('/login');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('button', { name: /google/i }).or(page.getByRole('link', { name: /google/i }))).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.locator('input[type="email"]')).toHaveCount(0);
  });

  test('導回頁帶 error=access_denied 顯示對應訊息', async ({ page }) => {
    const res = await page.goto('/auth/callback?error=access_denied');
    expect(res?.status()).toBe(200);
    await expect(page.getByText('你取消了 Google 登入')).toBeVisible();
  });
});
