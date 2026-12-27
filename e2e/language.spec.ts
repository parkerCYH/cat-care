import type { Page } from '@playwright/test';
import { test, expect, signInContextWith } from './support/fixtures';
import { createBowel, createCat, createFluid, createWeight } from './support/api';
import { visibleChinese } from './support/chinese';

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

test('在 App 裡登出再登入,選過的語言還在', async ({ context, signedInPage: page, createPlayer }) => {
  await page.goto('/');
  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();

  await signInContextWith(context, await createPlayer().then(({ cookie, playerId }) => ({ cookie, playerId })));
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

test.describe('英文畫面', () => {
  test.use({ locale: 'en-US' });

  test('每個頁面除了使用者資料看不到中文', async ({ signedInPage: page, session, housePlayer }) => {
    const cat = await createCat(session, 'Mimi');
    const weight = await createWeight(session, cat.id, 4200, 'ok');
    const fluid = await createFluid(session, cat.id, {
      site: 'other',
      siteOther: 'neck',
      fluidType: 'other',
      fluidTypeOther: 'saline',
      volumeMl: 100,
    });
    const bowel = await createBowel(session, cat.id, { isAbnormal: true });
    const pages = [
      ['/', 'See all history'],
      ['/history', 'List'],
      ['/history?view=chart', 'Chart'],
      ['/history?view=calendar', 'Sun'],
      ['/history?type=bloodwork', 'List'],
      ['/bowel/new', 'Log a bowel movement'],
      [`/bowel/${bowel.id}`, 'Abnormal record'],
      [`/bowel/${bowel.id}/edit`, 'Edit bowel record'],
      ['/vomit/new', 'Log vomiting'],
      ['/weight/new', 'Log weight'],
      [`/weight/${weight.id}`, 'Measured at'],
      [`/weight/${weight.id}/edit`, 'Weight (kg)'],
      ['/fluid-injection/new', 'Log fluids'],
      [`/fluid-injection/${fluid.id}`, 'Volume'],
      [`/fluid-injection/${fluid.id}/edit`, 'Edit fluid record'],
      ['/bloodwork/new', 'Enter bloodwork manually'],
      ['/bloodwork/photo', 'Scan a bloodwork report'],
      ['/bloodwork/table', 'No bloodwork records yet'],
      ['/chat', 'No conversations with AI yet'],
      ['/cats', 'Manage cats'],
      ['/cats/new', 'Add cat'],
      [`/cats/${cat.id}`, 'Co-caregivers'],
      [`/cats/${cat.id}/edit`, 'Edit cat'],
      [`/cats/${cat.id}/invite`, 'Invite a co-caregiver'],
      [`/cats/${cat.id}/transfer-chip`, 'Transfer microchip registration'],
      ['/nowhere', 'Page not found'],
    ];

    for (const [path, marker] of pages) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('body')).not.toContainText('Loading');
      await expect.soft(page.getByText(marker).first(), path).toBeVisible();
      expect.soft(await visibleChinese(page, housePlayer.name), path).toEqual([]);
    }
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
