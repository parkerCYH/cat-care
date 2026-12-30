import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { WEB_URL } from './support/local-api';

const signInButton = (page: Page) => page.getByRole('button', { name: '使用 Google 登入' });
const demoLink = (page: Page) => page.getByRole('link', { name: '先試用看看' });
const tagline = (page: Page) => page.getByRole('heading', { name: '幾個人一起照顧貓，紀錄放在同一個地方' });

function shortestToLongestLineRatio(page: Page) {
  return page.getByRole('heading', { level: 1 }).evaluate((heading) => {
    const text = heading.firstChild!;
    const lines = new Map<number, number>();
    for (let index = 0; index < text.textContent!.length; index += 1) {
      const range = document.createRange();
      range.setStart(text, index);
      range.setEnd(text, index + 1);
      const { top, width } = range.getBoundingClientRect();
      lines.set(Math.round(top), (lines.get(Math.round(top)) ?? 0) + width);
    }
    return Math.min(...lines.values()) / Math.max(...lines.values());
  });
}

async function signInAsAccountA(page: Page) {
  await signInButton(page).click();
  await page.getByRole('link', { name: '帳號 A' }).click();
}

test.describe('產品介紹首頁 (#280)', () => {
  test('沒登入打開 / 看到介紹首頁,試用按鈕進訪客版', async ({ page }) => {
    await page.goto('/');

    await expect(tagline(page)).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(signInButton(page)).toBeVisible();
    await demoLink(page).click();

    await expect(page).toHaveURL(`${WEB_URL}/demo`);
    await expect(page.getByText('示範模式', { exact: false })).toBeVisible();
  });

  test('沒登入按 Google 登入走原本的登入流程', async ({ page }) => {
    await page.goto('/');
    await signInAsAccountA(page);

    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
  });

  test('Google 登入送出中按鈕不能再按,失敗後可以再按', async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    await page.route('**/api/v1/cat-care/auth/service', (route) => route.fulfill({ json: { reachable: true } }));
    await page.route('**/api/v1/cat-care/auth/sign-in/social', async (route) => {
      await gate.promise;
      await route.fulfill({ status: 500, json: {} });
    });
    await page.goto('/');

    await signInButton(page).click();
    await expect(signInButton(page)).toBeDisabled();
    gate.resolve();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(signInButton(page)).toBeEnabled();
  });

  test('從登入服務按上一頁由快取還原介紹首頁,Google 登入按鈕可以再按', async ({ page }) => {
    await page.route('**/api/v1/cat-care/auth/service', (route) => route.fulfill({ json: { reachable: true } }));
    await page.route('**/api/v1/cat-care/auth/sign-in/social', (route) =>
      route.fulfill({ json: { url: '/e2e-stay-on-page' } }),
    );
    await page.route('**/e2e-stay-on-page', (route) => route.fulfill({ status: 204 }));
    await page.goto('/');

    const leaving = page.waitForRequest('**/e2e-stay-on-page');
    await signInButton(page).click();
    await leaving;
    await expect(signInButton(page)).toBeDisabled();

    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

    await expect(signInButton(page)).toBeEnabled();
  });

  test('已登入打開 / 是貓咪紀錄首頁,沒有先閃過介紹首頁', async ({ signedInPage: page }) => {
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector('a[href="/demo"]')) sessionStorage.setItem('e2e-saw-landing', 'true');
      }).observe(document, { childList: true, subtree: true });
    });
    await page.route('**/api/v1/cat-care/auth/get-session', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.continue();
    });

    await page.goto('/');

    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(tagline(page)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('e2e-saw-landing'))).toBeNull();
  });

  test('登入過期打開 / 到登入頁,重新登入後回到原本那一頁', async ({ page }) => {
    await page.goto('/');
    await signInAsAccountA(page);
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();

    await page.context().clearCookies({ name: /session/ });
    await page.goto('/');

    await expect(page).toHaveURL(`${WEB_URL}/login`);
    await expect(tagline(page)).toHaveCount(0);
    await signInAsAccountA(page);
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
  });

  test('自己按登出看到介紹首頁', async ({ page }) => {
    await page.goto('/weight/new');
    await signInAsAccountA(page);
    await expect(page).toHaveURL(`${WEB_URL}/weight/new`);

    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('button', { name: '登出' }).click();

    await expect(tagline(page)).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
  });

  test('沒登入直接打開 /weight/new,登入後到 /weight/new', async ({ page }) => {
    await page.goto('/weight/new');
    await expect(page).toHaveURL(`${WEB_URL}/login`);
    await signInAsAccountA(page);

    await expect(page.getByRole('heading', { name: '記一筆體重' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/weight/new`);
  });

  for (const viewport of [
    { width: 390, height: 760 },
    { width: 1280, height: 800 },
  ]) {
    test(`${viewport.width}px 看得到兩個按鈕,沒有左右捲動`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');

      await expect(demoLink(page)).toBeInViewport();
      await expect(signInButton(page)).toBeInViewport();
      expect(
        await page.evaluate(() =>
          [document.documentElement, document.querySelector('main')!].every((el) => el.scrollWidth <= el.clientWidth),
        ),
      ).toBe(true);
    });
  }

  for (const width of [390, 1280]) {
    test(`${width}px 的中英文標題換行後各行長度差不多`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      await expect(tagline(page)).toBeVisible();
      expect(await shortestToLongestLineRatio(page)).toBeGreaterThan(0.6);

      await page.getByRole('button', { name: 'English' }).click();
      await expect(page.getByRole('heading', { name: 'Care for your cat together' })).toBeVisible();
      expect(await shortestToLongestLineRatio(page)).toBeGreaterThan(0.6);
    });
  }

  test('驗血紀錄分頁的中英文說明都不提比對,截圖是單筆驗血紀錄', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '驗血紀錄' }).click();

    await expect(page.getByText('手動填寫每次的數值，之後隨時翻得到。')).toBeVisible();
    await expect(page.locator('main')).not.toContainText('比對');
    await expect(page.getByRole('img', { name: '驗血紀錄' })).toHaveAttribute('src', /bloodwork-zh/);

    await page.getByRole('button', { name: 'English' }).click();

    await expect(page.getByText('Enter the values from each test by hand and look them up any time later.')).toBeVisible();
    await expect(page.locator('main')).not.toContainText(/compare/i);
    await expect(page.getByRole('img', { name: 'Bloodwork records' })).toHaveAttribute('src', /bloodwork-en/);
  });

  test('首頁切換語言後,重新整理與訪客版都照選的語言', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.reload();

    await expect(page.getByRole('link', { name: 'Try the demo' })).toBeVisible();
    await page.getByRole('link', { name: 'Try the demo' }).click();
    await expect(page.getByText('Demo mode', { exact: false })).toBeVisible();
  });
});

test.describe('產品介紹首頁:系統語言英文 (#280)', () => {
  test.use({ locale: 'en-US' });

  test('沒選過語言照系統語言顯示英文', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('link', { name: 'Try the demo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  });
});
