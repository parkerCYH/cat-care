import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat, createBowel } from './support/api';

const recordLinks = 'li a[href^="/bowel/"]';

test.use({ timezoneId: 'Asia/Taipei' });

test.describe('登入後:排便', () => {
  test('排便新增存檔後出現在紀錄表', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `排便新增-${tag}`);

    await page.goto('/bowel/new');
    await page.getByRole('button', { name: '偏軟' }).click();
    await page.getByLabel('異常').check();
    await page.getByLabel('備註').fill(`新增備註-${tag}`);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/history?type=bowel');
    await expect(page.locator(recordLinks)).toHaveCount(1);
    await expect(page.locator(recordLinks).first()).toContainText('偏軟');
  });

  test('排便編輯帶入原值並可存檔', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `排便編輯-${tag}`);
    const record = await createBowel(session, cat.id, {
      stoolType: 'hard',
      isAbnormal: true,
      notes: `原備註-${tag}`,
    });

    await page.goto(`/bowel/${record.id}/edit`);
    await expect(page.locator('#stoolType')).toHaveValue('hard');
    await expect(page.getByLabel('標記為異常')).toBeChecked();
    await expect(page.locator('#notes')).toHaveValue(`原備註-${tag}`);

    await page.locator('#stoolType').selectOption('watery');
    await page.getByLabel('標記為異常').uncheck();
    await page.locator('#notes').fill(`新備註-${tag}`);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(new RegExp(`/bowel/${record.id}$`));
    await expect(page.getByText('水便')).toBeVisible();
    await expect(page.getByText(`新備註-${tag}`)).toBeVisible();
  });
});
