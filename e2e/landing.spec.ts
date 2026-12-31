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
  test('沒登入按 Google 登入走原本的登入流程', async ({ page }) => {
    await page.goto('/');
    await signInAsAccountA(page);

    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/`);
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

  test('首頁切換語言後,重新整理與訪客版都照選的語言', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'English' }).click();
    await page.reload();

    await expect(page.getByRole('link', { name: 'Try the demo' })).toBeVisible();
    await page.getByRole('link', { name: 'Try the demo' }).click();
    await expect(page.getByText('Demo mode', { exact: false })).toBeVisible();
  });
});
