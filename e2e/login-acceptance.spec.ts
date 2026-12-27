import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { PREVIEW_URL, WEB_URL } from './support/local-api';

const loginButton = (page: Page) => page.getByRole('button', { name: '使用 Google 登入' });

async function useFreshAccounts(page: Page) {
  const accountA = randomUUID();
  await page.context().addCookies(
    [
      { name: 'e2e_account_a', value: accountA },
      { name: 'e2e_account_b', value: randomUUID() },
    ].map((cookie) => ({ ...cookie, domain: 'localhost', path: '/' })),
  );
  return accountA.slice(0, 8);
}

async function chooseAccount(page: Page, label: '帳號 A' | '帳號 B' | '取消') {
  await loginButton(page).click();
  await page.getByRole('link', { name: label }).click();
}

async function addCat(page: Page, name: string) {
  const response = await page.request.post('/api/v1/cat-care/cats', { data: { name } });
  expect(response.ok()).toBe(true);
}

async function logout(page: Page) {
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('button', { name: '登出' }).click();
  await expect(loginButton(page)).toBeVisible();
}

test.describe('完整登入', () => {
  for (const [label, origin] of [
    ['開發版', WEB_URL],
    ['建置版(PWA)', PREVIEW_URL],
  ]) {
    test(`${label}:按登入、選帳號、回到原本要去的那一頁`, async ({ page }) => {
      await useFreshAccounts(page);
      await page.goto(`${origin}/weight/new`);
      await expect(page).toHaveURL(`${origin}/login`);
      if (origin === PREVIEW_URL) {
        await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
        await page.reload();
        expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
      }

      await chooseAccount(page, '帳號 A');

      await expect(page.getByRole('heading', { name: '記一筆體重' })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(`${origin}/weight/new`);
      await expect(loginButton(page)).toHaveCount(0);
      expect(await page.evaluate(() => Object.keys(window.localStorage).join(','))).not.toMatch(
        /auth|token|session/i,
      );
    });
  }

  test('在選帳號時取消,顯示訊息與重新登入', async ({ page }) => {
    await page.goto('/login');
    await chooseAccount(page, '取消');

    await expect(page.getByRole('alert')).toHaveText('你取消了 Google 登入');
    await expect(page.getByRole('link', { name: '重新登入' })).toBeVisible();
  });

  test('登入服務連不上時顯示訊息,留在登入頁', async ({ page }) => {
    await page.route('**/api/v1/cat-care/auth/service', (route) =>
      route.fulfill({ json: { reachable: false } }),
    );
    await page.goto('/login');
    await loginButton(page).click();

    await expect(page.getByRole('alert')).toHaveText('連不上登入服務,請稍後再試');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('session 過期回到登入頁,重新登入後回到原本那一頁', async ({ page }) => {
    await useFreshAccounts(page);
    await page.goto('/login');
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await addCat(page, '過期貓');
    await expect(async () => {
      await page.goto('/');
      await expect(page.getByRole('link', { name: /看全部歷史/ })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    await page.context().clearCookies({ name: /session/ });
    await page.getByRole('link', { name: /看全部歷史/ }).click();

    await expect(page).toHaveURL(`${WEB_URL}/login`);
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${WEB_URL}/history`);
  });

  test('A 登出、B 登入同一台裝置,看不到 A 的貓,斷線與上一頁也一樣', async ({
    page,
    context,
  }) => {
    const suffix = await useFreshAccounts(page);
    const catName = `甲貓-${suffix}`;
    await page.goto(`${PREVIEW_URL}/login`);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${PREVIEW_URL}/`);
    await addCat(page, catName);
    await expect(async () => {
      await page.goto(`${PREVIEW_URL}/cats`);
      await expect(page.getByText(catName).first()).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });

    await logout(page);
    await page.goBack();
    await expect(loginButton(page)).toBeVisible();
    await expect(page.getByText(catName)).toHaveCount(0);

    await chooseAccount(page, '帳號 B');
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page.getByText(catName)).toHaveCount(0);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText(catName)).toHaveCount(0);
  });

  test('在首頁以外的頁面登出,換另一個帳號登入到首頁', async ({ page }) => {
    await useFreshAccounts(page);
    await page.goto('/weight/new');
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${WEB_URL}/weight/new`);

    await logout(page);
    await chooseAccount(page, '帳號 B');

    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
  });

  test('登出後按上一頁再登入到首頁,之後 session 過期仍回到原本那一頁', async ({ page }) => {
    await useFreshAccounts(page);
    await page.goto('/login');
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('link', { name: '貓咪管理' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/cats`);
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('link', { name: '歷史紀錄' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/history`);

    await logout(page);
    await page.goBack();
    await expect(page).toHaveURL(`${WEB_URL}/login`);
    expect(
      await page.evaluate(() => window.sessionStorage.getItem('cat-care:redirect-after-login')),
    ).toBe('/cats');
    await expect(loginButton(page)).toBeVisible();
    await chooseAccount(page, '帳號 A');
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);

    await addCat(page, '過期貓');
    await page.reload();
    await expect(page.getByRole('link', { name: /看全部歷史/ })).toBeVisible();
    await page.context().clearCookies({ name: /session/ });
    await page.evaluate(() => {
      window.history.pushState(null, '', '/history?view=chart&type=weight');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(`${WEB_URL}/login`);
    await chooseAccount(page, '帳號 A');

    await expect(page).toHaveURL(`${WEB_URL}/history?view=chart&type=weight`);
  });

  test('登出失敗時顯示訊息,留在原本的頁面', async ({ page }) => {
    await useFreshAccounts(page);
    await page.goto('/weight/new');
    await chooseAccount(page, '帳號 A');
    await expect(page).toHaveURL(`${WEB_URL}/weight/new`);
    await page.route('**/api/v1/cat-care/auth/sign-out', (route) => route.fulfill({ status: 500 }));

    const alertMessage = page.waitForEvent('dialog').then(async (alert) => {
      const message = alert.message();
      await alert.accept();
      return message;
    });
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('button', { name: '登出' }).click();
    expect(await alertMessage).toBe('登出失敗,請再試一次');

    await expect(page).toHaveURL(`${WEB_URL}/weight/new`);
    await expect(page.getByRole('heading', { name: '記一筆體重' })).toBeVisible();
  });
});
