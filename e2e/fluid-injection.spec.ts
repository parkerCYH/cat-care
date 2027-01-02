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
    await expect(page).toHaveURL(/\/fluid-injection$/);

    await page.goto('/history?type=fluid');
    await expect(page.getByText('137 ml')).toBeVisible();
  });

  test('點滴編輯存檔:沒改選項時「其他」文字保留', async ({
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
    await page.locator('#volumeMl').fill('91');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/fluid-injection$/);
    await expect(page.getByText('91 ml')).toBeVisible();
    await expect(page.getByText(`腹側-${tag}`)).toBeVisible();
    await page.goto(`/fluid-injection/${record.id}`);
    await expect(page.getByText(`特殊液-${tag}`)).toBeVisible();
  });
});
