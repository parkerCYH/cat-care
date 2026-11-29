import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat, createBowel } from './support/api';

const recordLinks = 'li a[href^="/bowel/"]';

function dateParam(offsetDays: number) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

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

    await page.goto('/bowel/table');
    await expect(page.locator(recordLinks)).toHaveCount(1);
    await expect(page.locator(recordLinks).first()).toContainText('偏軟');
    await expect(page.getByLabel('異常', { exact: true })).toBeVisible();
    await expect(page.getByLabel('有備註')).toBeVisible();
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

  test('排便歷史超過 20 筆,改異常篩選、開始日期、結束日期都回第一頁 20 筆', async ({
    signedInPage: page,
    session,
  }) => {
    test.setTimeout(120_000);
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `排便分頁-${tag}`);
    const now = Date.now();
    for (let start = 0; start < 45; start += 15) {
      await Promise.all(
        Array.from({ length: 15 }, (_, i) =>
          createBowel(session, cat.id, {
            recordedAt: new Date(now - (start + i) * 60_000).toISOString(),
            stoolType: 'soft',
            isAbnormal: true,
            notes: `分頁-${tag}`,
          }),
        ),
      );
    }

    const loadAll = async () => {
      await expect(page.locator(recordLinks)).toHaveCount(20);
      await page.locator(recordLinks).last().scrollIntoViewIfNeeded();
      await expect(async () => {
        await page.mouse.wheel(0, 4000);
        expect(await page.locator(recordLinks).count()).toBeGreaterThan(20);
      }).toPass();
    };

    await page.goto('/bowel/table');
    await loadAll();
    await page.getByRole('button', { name: '僅異常' }).click();
    await expect(page.locator(recordLinks)).toHaveCount(20);

    await loadAll();
    await page.getByLabel('起始日期').fill(dateParam(-40));
    await expect(page.locator(recordLinks)).toHaveCount(20);

    await loadAll();
    await page.getByLabel('結束日期').fill(dateParam(1));
    await expect(page.locator(recordLinks)).toHaveCount(20);
  });
});
