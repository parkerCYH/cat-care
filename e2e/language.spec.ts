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

test.describe('系統語言是中文', () => {
  test('第一次打開顯示繁體中文', async ({ signedInPage: page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hant');
  });
});

test('表單填到一半切換語言,填的內容還在', async ({ signedInPage: page, session }) => {
  await createCat(session, 'Mimi');
  await page.goto('/weight/new');
  await page.getByLabel('體重 (kg)').fill('4.37');
  await page.getByLabel('備註').fill('half done');

  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await expect(page.getByLabel('Weight (kg)')).toHaveValue('4.37');
  await expect(page.getByLabel('Notes')).toHaveValue('half done');
});

test('沒選輸液種類就送出,中英文都看得到錯誤訊息', async ({ signedInPage: page, session }) => {
  await createCat(session, 'Mimi');
  await page.goto('/fluid-injection/new');
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page.getByText('請選擇部位')).toBeVisible();
  await expect(page.getByText('請選擇輸液種類', { exact: true }).last()).toBeVisible();

  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await expect(page.getByText('Please choose a site')).toBeVisible();
  await expect(page.getByText('Please choose a fluid type', { exact: true }).last()).toBeVisible();
});

test('驗血列表的今天分組標題跟著語言切換', async ({ signedInPage: page, session }) => {
  await createCat(session, 'Mimi');
  await page.goto('/bloodwork/new');
  await page.getByRole('button', { name: '儲存' }).waitFor();
  await page.locator('input[type="number"]').first().fill('133');
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/);

  await page.goto('/bloodwork/table');
  await expect(page.getByText('今天', { exact: true })).toBeVisible();

  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await expect(page.getByText('Today', { exact: true })).toBeVisible();
  await expect(page.getByText('今天', { exact: true })).toHaveCount(0);
});
