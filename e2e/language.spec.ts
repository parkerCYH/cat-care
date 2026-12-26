import type { Page } from '@playwright/test';
import { test, expect, signInContextWith } from './support/fixtures';

async function openSettings(page: Page, menu: string, settings: string) {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('button', { name: settings }).click();
}

test.describe('系統語言是英文', () => {
  test.use({ locale: 'en-US' });

  test('第一次打開顯示英文,選了中文重新整理後仍是中文', async ({ signedInPage: page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await openSettings(page, 'Open menu', 'Settings');
    await page.getByRole('button', { name: '中文' }).click();
    await expect(page.getByRole('dialog', { name: '系統設定' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');

    await page.reload();
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
  });

  test('選過的語言重新登入後還在', async ({ context, signedInPage: page, session }) => {
    await page.goto('/');
    await openSettings(page, 'Open menu', 'Settings');
    await page.getByRole('button', { name: '中文' }).click();

    await context.clearCookies();
    await signInContextWith(context, session);
    await page.goto('/');
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
  });
});

test.describe('系統語言是中文', () => {
  test('第一次打開顯示繁體中文', async ({ signedInPage: page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
  });
});
