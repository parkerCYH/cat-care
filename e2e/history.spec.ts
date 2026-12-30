import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat, createWeight } from './support/api';

const rows = (page: Page) => page.locator('main section li a');

function daysAgo(days: number, minutes = 0): string {
  return new Date(Date.now() - days * 86_400_000 - minutes * 60_000).toISOString();
}

async function seedAll(session: HousePlayerSession) {
  const cat = await createCat(session, `歷史-${randomUUID().slice(0, 8)}`);
  const bowel = await createBowel(session, cat.id, {
    recordedAt: daysAgo(0, 1),
    stoolType: 'watery',
    isAbnormal: true,
  });
  await apiRequest(session, 'POST', `/cats/${cat.id}/vomit-records`, {
    recordedAt: daysAgo(0, 2),
    vomitType: 'hairball',
  });
  await apiRequest(session, 'POST', `/cats/${cat.id}/fluid-injections`, {
    injectedAt: daysAgo(1),
    site: 'left',
    fluidType: 'normalSaline',
    volumeMl: 137,
  });
  await createWeight(session, cat.id, 4370, '');
  await apiRequest(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
    recordedAt: daysAgo(2),
    crea: 2.1,
  });
  return { cat, bowel };
}

test.describe('歷史紀錄', () => {
  test('篩選重新整理後還在', async ({ signedInPage: page, session }) => {
    await seedAll(session);
    await page.goto('/history');
    const chip = page.getByRole('button', { name: '排便', exact: true });
    await chip.click();
    await expect(page).toHaveURL(/type=bowel$/);
    await page.reload();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText(['水便']);
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  test('往下捲載入更早的,跨過好幾個月沒紀錄;點進詳情返回後篩選與捲動不變', async ({
    signedInPage: page,
    session,
  }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    const cat = await createCat(session, `捲動-${randomUUID().slice(0, 8)}`);
    await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        createBowel(session, cat.id, { recordedAt: daysAgo(1, i), stoolType: 'soft', isAbnormal: true }),
      ),
    );
    await createBowel(session, cat.id, { recordedAt: daysAgo(200), stoolType: 'hard', isAbnormal: true });

    await page.goto('/history?type=bowel');
    await expect(rows(page)).toHaveCount(20);
    await rows(page).last().scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 4000);
    await expect(rows(page)).toHaveCount(21);
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    await rows(page).nth(15).scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    expect(before).toBeGreaterThan(0);
    await rows(page).nth(15).click();
    await expect(page).toHaveURL(/\/bowel\/[^/]+$/);
    await page.goBack();
    await expect(page).toHaveURL(/type=bowel$/);
    await expect(rows(page)).toHaveCount(21);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);
  });

  test('舊網址導到歷史頁', async ({
    signedInPage: page,
    session,
  }) => {
    await createCat(session, `舊網址-${randomUUID().slice(0, 8)}`);
    for (const [path, type] of [
      ['/bowel/table', 'bowel'],
      ['/weight/table', 'weight'],
      ['/fluid-injection/table', 'fluid'],
    ]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/history\\?type=${type}$`));
    }
  });

  test('修改與刪除一筆後歷史頁跟著變', async ({ signedInPage: page, session }) => {
    const { bowel } = await seedAll(session);
    await page.goto(`/bowel/${bowel.id}/edit`);
    await page.locator('#stoolType').selectOption('mucous');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(new RegExp(`/bowel/${bowel.id}$`));
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('link', { name: '歷史紀錄' }).click();
    await page.getByRole('button', { name: '排便', exact: true }).click();
    await expect(rows(page)).toContainText(['黏液便']);

    await rows(page).click();
    await page.getByRole('button', { name: '刪除' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: '刪除' }).click();
    await expect(page).toHaveURL(/\/history\?type=bowel$/);
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
  });
});
