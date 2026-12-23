import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat } from './support/api';

const rows = (page: Page) => page.locator('main section li a');
const timelinePattern = '**/api/v1/cat-care/cats/*/timeline*';
const tag = () => randomUUID().slice(0, 8);

function at(daysBack: number, hour: number): string {
  const taipeiOffsetMs = 8 * 60 * 60 * 1000;
  const date = new Date(Date.now() + taipeiOffsetMs - daysBack * 86_400_000).toISOString().slice(0, 10);
  return new Date(`${date}T0${hour}:00:00+08:00`).toISOString();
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

  test('6 顆按鈕排成 2 排、沒有橫向捲動,各自進到記錄頁', async ({ signedInPage: page, session }) => {
    await createCat(session, `首頁按鈕-${tag()}`);
    const actions = [
      ['排便', '/bowel/new'],
      ['嘔吐', '/vomit/new'],
      ['點滴', '/fluid-injection/new'],
      ['體重', '/weight/new'],
      ['驗血拍照', '/bloodwork/photo'],
      ['驗血手動', '/bloodwork/new'],
    ];
    await page.goto('/');
    const tops: number[] = [];
    for (const [name] of actions) {
      const box = await page.getByRole('link', { name, exact: true }).boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(48);
      tops.push(Math.round(box?.y ?? 0));
    }
    expect(new Set(tops.slice(0, 3)).size).toBe(1);
    expect(new Set(tops.slice(3)).size).toBe(1);
    expect(tops[3]).toBeGreaterThan(tops[0]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);

    for (const [name, path] of actions) {
      await page.goto('/');
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });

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

    await page.goto('/');
    const day = (volume: number) => [
      /驗血紀錄/,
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
    expect(calls).toEqual(['timeline']);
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

  test('載入失敗顯示錯誤與重試,按鈕照樣能按', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `首頁失敗-${tag()}`);
    await createBowel(session, cat.id, { stoolType: 'soft', isAbnormal: false });
    await page.route(timelinePattern, (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto('/');
    await expect(page.getByText('載入失敗')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('link', { name: '排便', exact: true }).click();
    await expect(page).toHaveURL(/\/bowel\/new$/);

    await page.goto('/');
    await expect(page.getByText('載入失敗')).toBeVisible({ timeout: 20_000 });
    await page.unroute(timelinePattern);
    await page.getByRole('button', { name: '點擊重試' }).click();
    await expect(rows(page)).toContainText(['偏軟']);
  });

  test('還沒有貓咪時看得到新增貓咪的入口', async ({ signedInPage: page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: '+ 新增貓咪' })).toBeVisible();
  });
});
