import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat, createBowel } from './support/api';

const recordLinks = 'li a[href^="/bowel/"]';

test.use({ timezoneId: 'Asia/Taipei' });

test.describe('登入後:排便日曆', () => {
  test('台灣時間早上 7 點的紀錄算在當天', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `日曆當天-${randomUUID().slice(0, 8)}`);
    await createBowel(session, cat.id, { recordedAt: new Date('2026-12-21T07:00:00+08:00').toISOString(), isAbnormal: false });
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00+08:00'));

    await page.goto('/bowel/calendar');
    await page.getByRole('button', { name: /^21(?!\d)/ }).click();
    await expect(page.locator(recordLinks)).toHaveCount(1);
    await expect(page.locator(recordLinks)).toContainText('07:00');

    await page.getByRole('button', { name: /^20(?!\d)/ }).click();
    await expect(page.getByText('當天無紀錄')).toBeVisible();
    await expect(page.locator(recordLinks)).toHaveCount(0);
  });

  test('某月 1 日早上 7 點的紀錄算在那個月', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `日曆月初-${randomUUID().slice(0, 8)}`);
    await createBowel(session, cat.id, { recordedAt: new Date('2026-12-01T07:00:00+08:00').toISOString(), isAbnormal: false });
    await page.clock.setFixedTime(new Date('2026-12-15T12:00:00+08:00'));

    await page.goto('/bowel/calendar');
    await page.getByRole('button', { name: /^1(?!\d)/ }).click();
    await expect(page.locator(recordLinks)).toHaveCount(1);

    const previousMonth = page.waitForResponse((res) => res.url().includes('from=2026-11-01'));
    await page.getByRole('button', { name: '上個月' }).click();
    await previousMonth;
    await expect(page.getByRole('button', { name: /^30(?!\d)/ })).toBeEnabled();
    await expect(page.getByLabel('皆正常')).toHaveCount(0);
    await page.getByRole('button', { name: /^30(?!\d)/ }).click();
    await expect(page.getByText('當天無紀錄')).toBeVisible();
  });
});
