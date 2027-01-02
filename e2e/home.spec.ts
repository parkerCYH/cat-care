import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat } from './support/api';
import { openBuiltApp } from './support/built-app';

const rows = (page: Page) => page.locator('main section li a');
const tag = () => randomUUID().slice(0, 8);

function at(daysBack: number, hour: number): string {
  const taipeiOffsetMs = 8 * 60 * 60 * 1000;
  const date = new Date(Date.now() + taipeiOffsetMs - daysBack * 86_400_000).toISOString().slice(0, 10);
  return new Date(`${date}T00:00:00.00${hour}+08:00`).toISOString();
}

async function seedDay(session: HousePlayerSession, catId: string, daysBack: number, volume: number) {
  await createBowel(session, catId, { recordedAt: at(daysBack, 1), stoolType: 'watery', isAbnormal: true });
  await createBowel(session, catId, { recordedAt: at(daysBack, 2), stoolType: 'soft', isAbnormal: false });
  await apiRequest(session, 'POST', `/cats/${catId}/vomit-records`, {
    recordedAt: at(daysBack, 3),
    vomitType: 'hairball',
  });
  await apiRequest(session, 'POST', `/cats/${catId}/fluid-injections`, {
    injectedAt: at(daysBack, 4),
    site: 'left',
    fluidType: 'normalSaline',
    volumeMl: volume,
  });
  await apiRequest(session, 'POST', `/cats/${catId}/weight-records`, {
    measuredAt: at(daysBack, 5),
    weightGrams: 4000 + volume,
    method: 'catScale',
  });
  await apiRequest(session, 'POST', `/cats/${catId}/bloodwork-records`, {
    recordedAt: at(daysBack, 6),
    crea: 2.1,
  });
}

test.describe('首頁', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('列出今天與昨天的全部紀錄,由新到舊,不含前天,只打一次 timeline', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `首頁紀錄-${tag()}`);
    await seedDay(session, cat.id, 0, 101);
    await seedDay(session, cat.id, 1, 102);
    await seedDay(session, cat.id, 2, 103);
    const calls: string[] = [];
    page.on('requestfinished', (request) => {
      if (request.method() === 'GET' && request.url().includes('/cat-care/cats/')) {
        calls.push(new URL(request.url()).pathname.split('/').pop() ?? '');
      }
    });

    await openBuiltApp(page, '/');
    const day = (volume: number) => [
      /健康檢查 · 驗血/,
      /kg/,
      new RegExp(`${volume} ml`),
      /毛球/,
      /偏軟/,
      /水便/,
    ];
    await expect(rows(page)).toHaveText([...day(101), ...day(102)]);
    await expect(page.getByRole('heading', { name: /^今天 / })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^昨天 / })).toBeVisible();
    await expect(page.getByText('103 ml')).toHaveCount(0);
    expect([...calls].sort()).toEqual([
      'bowel-movements',
      'timeline',
      'visit-records',
      'vomit-records',
      'weight-records',
    ]);
  });

  test('新增一筆後回首頁看得到;點一列進詳情;看全部歷史進歷史頁', async ({
    signedInPage: page,
    session,
  }) => {
    await createCat(session, `首頁新增-${tag()}`);
    await page.goto('/');
    await expect(page.getByText('今天和昨天還沒有紀錄')).toBeVisible();

    await page.getByRole('link', { name: '體重', exact: true }).click();
    await page.getByRole('spinbutton').fill('4.56');
    const response = page.waitForResponse(
      (res) => res.request().method() === 'POST' && res.url().endsWith('/weight-records'),
    );
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await page.goto('/');
    await expect(rows(page)).toContainText(['4.56kg']);
    await expect(page.getByText('當天無紀錄')).toBeVisible();

    await rows(page).click();
    await expect(page).toHaveURL(/\/weight\/[^/]+$/);
    await page.goto('/');
    await page.getByRole('link', { name: '看全部歷史' }).click();
    await expect(page).toHaveURL(/\/history$/);
  });
});
