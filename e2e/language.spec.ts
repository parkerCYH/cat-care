import { test, expect, signInContextWith } from './support/fixtures';
import { createCat } from './support/api';
import { openSettings } from './support/language';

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

test('在 App 裡登出再登入,選過的語言還在', async ({ context, signedInPage: page, createPlayer }) => {
  await page.goto('/');
  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();

  await signInContextWith(context, await createPlayer());
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
});

test('切成英文後,首頁、歷史頁、系統設定顯示英文,重新整理後還是英文', async ({ signedInPage: page, session }) => {
  await createCat(session, 'Momo');
  await page.goto('/');
  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();

  await page.goto('/');
  await page.reload();
  await expect(page.getByRole('link', { name: 'See all history' })).toBeVisible();

  await page.goto('/history');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Calendar' })).toBeVisible();

  await openSettings(page, 'Open menu', 'Settings');
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Language')).toBeVisible();
});
