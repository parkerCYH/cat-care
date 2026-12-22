import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat, createWeight } from './support/api';

const rows = (page: Page) => page.locator('main section li a');
const timelinePattern = '**/api/v1/cat-care/cats/*/timeline*';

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
  test('5 種紀錄由新到舊混排,摘要與異常標示正確,只打一次 timeline', async ({
    signedInPage: page,
    session,
  }) => {
    await seedAll(session);
    const calls: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'GET' && request.url().includes('/cat-care/cats/')) {
        calls.push(new URL(request.url()).pathname.split('/').pop() ?? '');
      }
    });

    await page.goto('/history');
    await expect(rows(page)).toHaveText([
      /4\.37 kg · /,
      /水便/,
      /毛球/,
      /左側 · 137 ml/,
      /驗血紀錄/,
    ]);
    await expect(page.getByText('水便')).toHaveClass(/text-red-600/);
    await expect(page.getByText('毛球')).not.toHaveClass(/text-red-600/);
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
    expect(calls).toEqual(['timeline']);
  });

  test('驗血草稿標待確認', async ({ signedInPage: page, session }) => {
    await createCat(session, `草稿-${randomUUID().slice(0, 8)}`);
    await page.route(timelinePattern, async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: {
          items: [{ id: 'draft-1', type: 'bloodwork', status: 'draft', occurredAt: daysAgo(0) }],
          previousDate: null,
        },
      });
    });

    await page.goto('/history');
    await expect(rows(page)).toContainText(['待確認']);
  });

  test('6 種篩選只留對應類型,重新整理後還在;驗血才有請 AI 給建議', async ({
    signedInPage: page,
    session,
  }) => {
    await seedAll(session);
    await page.goto('/history');
    const advice = page.getByRole('link', { name: '請 AI 給建議' });
    const cases = [
      ['排便', 'bowel', '水便'],
      ['嘔吐', 'vomit', '毛球'],
      ['點滴', 'fluid', '137 ml'],
      ['體重', 'weight', '4.37 kg'],
      ['驗血', 'bloodwork', '驗血紀錄'],
    ];
    for (const [label, type, text] of cases) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`type=${type}$`));
      await expect(rows(page)).toHaveCount(1);
      await expect(rows(page)).toContainText([text]);
      await expect(advice).toHaveCount(type === 'bloodwork' ? 1 : 0);
      await page.reload();
      await expect(rows(page)).toContainText([text]);
      await expect(page.getByRole('button', { name: label, exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    await advice.click();
    await expect(page).toHaveURL(/\/bloodwork\/table$/);
    await page.goto('/history?type=bloodwork');
    await page.getByRole('button', { name: '全部' }).click();
    await expect(rows(page)).toHaveCount(5);
    await expect(advice).toHaveCount(0);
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

  test('篩選後最近範圍沒資料會繼續往更早載入', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `續載-${randomUUID().slice(0, 8)}`);
    await createWeight(session, cat.id, 4000, '');
    await createBowel(session, cat.id, { recordedAt: daysAgo(150), stoolType: 'hard', isAbnormal: false });

    await page.goto('/history?type=bowel');
    await expect(rows(page)).toContainText(['偏硬']);
  });

  test('舊網址導到歷史頁;選單只剩歷史紀錄;沒有紀錄顯示空白狀態', async ({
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
    await expect(page.getByText('還沒有任何紀錄')).toBeVisible();

    await page.getByRole('button', { name: '開啟選單' }).click();
    await expect(page.getByRole('link', { name: '歷史紀錄' })).toBeVisible();
    await expect(page.getByRole('link', { name: '點滴歷史' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: '驗血歷史' })).toHaveCount(0);
  });

  test('修改與刪除一筆後歷史頁跟著變', async ({ signedInPage: page, session }) => {
    const { bowel } = await seedAll(session);
    await page.goto('/history?type=bowel');
    await rows(page).click();
    await page.goto('/history?type=bowel');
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

  test('載入失敗顯示錯誤,重試後恢復', async ({ signedInPage: page, session }) => {
    await seedAll(session);
    await page.route(timelinePattern, (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto('/history');
    await expect(page.getByText('載入失敗')).toBeVisible({ timeout: 20_000 });
    await page.unroute(timelinePattern);
    await page.getByRole('button', { name: '重試' }).click();
    await expect(rows(page)).toHaveCount(5);
  });
});
