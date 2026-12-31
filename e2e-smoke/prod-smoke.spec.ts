import { test, expect } from '@playwright/test';

const CAT_CARE_URL = process.env.SMOKE_CAT_CARE_URL ?? 'https://cat-care-hazel.vercel.app';
const API = `${CAT_CARE_URL}/api/v1/cat-care`;

test.describe('cat-care 正式站後端', () => {
  test('/health 回 200 並帶 commit', async ({ request }) => {
    const res = await request.get(`${API}/health`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.commit).toMatch(/^[0-9a-f]{40}$/);
    const expected = process.env.SMOKE_COMMIT;
    if (expected) expect(body.commit.startsWith(expected)).toBe(true);
  });

  test('登入服務連得上', async ({ request }) => {
    const res = await request.get(`${API}/auth/service`);
    expect(await res.json()).toEqual({ reachable: true });
  });

  test('開始登入拿到登入服務的網址', async ({ request }) => {
    test.skip(!process.env.SMOKE_SIGN_IN, '會在資料庫寫一筆登入暫存資料,設 SMOKE_SIGN_IN=1 才跑');
    const res = await request.post(`${API}/auth/sign-in/social`, {
      headers: { origin: CAT_CARE_URL },
      data: {
        provider: 'parker',
        callbackURL: '/login/callback',
        errorCallbackURL: '/login/callback',
      },
    });
    expect(res.status()).toBe(200);
    const url = new URL((await res.json()).url);
    expect(url.protocol).toBe('https:');
    expect(url.searchParams.get('redirect_uri')).toBe(`${API}/auth/callback/parker`);
  });

  test('沒登入時沒有 session,貓咪清單回 401', async ({ request }) => {
    expect(await (await request.get(`${API}/auth/get-session`)).json()).toBeNull();
    expect((await request.get(`${API}/cats`)).status()).toBe(401);
  });

  test('測試帳號回 404', async ({ request }) => {
    const res = await request.post(`${API}/auth/test-accounts`, {
      headers: { origin: CAT_CARE_URL },
      data: {},
    });
    expect(res.status()).toBe(404);
  });
});

test.describe('cat-care 正式站', () => {
  test('沒登入打開 / 看到介紹首頁', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: '幾個人一起照顧貓，紀錄放在同一個地方' })).toBeVisible();
    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.getByRole('link', { name: '先試用看看' })).toBeVisible();
  });

  test('打開 /demo 看到示範貓', async ({ page }) => {
    const res = await page.goto('/demo');
    expect(res?.status()).toBe(200);
    await expect(page.getByText('示範模式', { exact: false })).toBeVisible();
    await expect(page.getByText('麻糬').first()).toBeVisible();
  });

  test('登入頁回 200,有 Google 登入按鈕,沒有 House Player 表單', async ({ page }) => {
    const res = await page.goto('/login');
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('button', { name: /google/i }).or(page.getByRole('link', { name: /google/i }))).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.locator('input[type="email"]')).toHaveCount(0);
  });

  test('導回頁帶 error=access_denied 顯示對應訊息', async ({ page }) => {
    const res = await page.goto('/login/callback?error=access_denied');
    expect(res?.status()).toBe(200);
    await expect(page.getByText('你取消了 Google 登入')).toBeVisible();
  });
});
