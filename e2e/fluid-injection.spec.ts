import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat, createFluid } from './support/api';

test.describe('登入後:點滴', () => {
  test('點滴新增存檔後出現在紀錄表', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `點滴新增-${tag}`);

    await page.goto('/fluid-injection/new');
    await page.getByRole('button', { name: '左側' }).click();
    await page.getByLabel('cc 數量').fill('137');
    await page.locator('select').selectOption('normalSaline');
    await page.getByLabel('備註').fill(`新增備註-${tag}`);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/fluid-injection/table');
    await expect(page.getByText('137 ml')).toBeVisible();
  });

  test('點滴新增:部位與輸液種類從「其他」改選別的後,文字欄清空', async ({
    signedInPage: page,
    session,
  }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `點滴清空-${tag}`);

    await page.goto('/fluid-injection/new');
    await page.getByRole('button', { name: '其他' }).click();
    await page.getByPlaceholder('請說明部位').fill(`部位-${tag}`);
    await page.locator('select').selectOption('other');
    await page.getByPlaceholder('請說明輸液種類').fill(`輸液-${tag}`);

    await page.getByRole('button', { name: '左側' }).click();
    await page.locator('select').selectOption('normalSaline');
    await page.getByRole('button', { name: '其他' }).click();
    await page.locator('select').selectOption('other');

    await expect(page.getByPlaceholder('請說明部位')).toHaveValue('');
    await expect(page.getByPlaceholder('請說明輸液種類')).toHaveValue('');
  });

  test('點滴編輯帶入原值;沒改選項時「其他」文字保留,改選項後清空', async ({
    signedInPage: page,
    session,
  }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `點滴編輯-${tag}`);
    const record = await createFluid(session, cat.id, {
      site: 'other',
      siteOther: `腹側-${tag}`,
      fluidType: 'other',
      fluidTypeOther: `特殊液-${tag}`,
      volumeMl: 88,
      notes: `原備註-${tag}`,
    });

    await page.goto(`/fluid-injection/${record.id}/edit`);
    await expect(page.locator('#volumeMl')).toHaveValue('88');
    await expect(page.locator('#notes')).toHaveValue(`原備註-${tag}`);
    await expect(page.locator('#fluidType')).toHaveValue('other');
    await expect(page.getByPlaceholder('請說明部位')).toHaveValue(`腹側-${tag}`);
    await expect(page.getByPlaceholder('請說明輸液種類')).toHaveValue(`特殊液-${tag}`);

    await page.locator('#volumeMl').fill('91');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(new RegExp(`/fluid-injection/${record.id}$`));
    await expect(page.getByText('91 ml')).toBeVisible();
    await expect(page.getByText(`腹側-${tag}`)).toBeVisible();
    await expect(page.getByText(`特殊液-${tag}`)).toBeVisible();

    await page.goto(`/fluid-injection/${record.id}/edit`);
    await page.getByRole('button', { name: '右側' }).click();
    await page.locator('#fluidType').selectOption('normalSaline');
    await page.getByRole('button', { name: '其他' }).click();
    await page.locator('#fluidType').selectOption('other');
    await expect(page.getByPlaceholder('請說明部位')).toHaveValue('');
    await expect(page.getByPlaceholder('請說明輸液種類')).toHaveValue('');
  });
});
