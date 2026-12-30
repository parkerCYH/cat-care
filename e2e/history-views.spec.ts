import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat } from './support/api';
import { openBuiltApp } from './support/built-app';

test.use({
  timezoneId: 'Asia/Taipei',
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

const NOW = new Date('2026-12-21T12:00:00+08:00');
const range = (page: Page) => page.getByTestId('chart-range');
const records = (page: Page) => page.getByRole('region', { name: '當天紀錄' }).getByRole('link');
const dot = (page: Page, type: string, day: string) =>
  page.locator(`svg circle[data-type="${type}"][data-day="${day}"]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const at = (day: string) => new Date(`${day}T07:00:00+08:00`).toISOString();

async function seed(session: HousePlayerSession) {
  const cat = await createCat(session, `看法-${randomUUID().slice(0, 8)}`);
  await createBowel(session, cat.id, { recordedAt: at('2026-12-21'), isAbnormal: true });
  await createBowel(session, cat.id, { recordedAt: at('2026-12-01'), isAbnormal: false });
  await apiRequest(session, 'POST', `/cats/${cat.id}/vomit-records`, {
    recordedAt: at('2026-12-10'),
    vomitType: 'hairball',
  });
  return cat;
}

async function open(page: Page, path: string) {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
}

async function tapDay(page: Page, type: string, day: string) {
  const target = (await dot(page, type, day).boundingBox())!;
  await page.touchscreen.tap(target.x + target.width / 2, target.y + target.height / 2);
}

async function touch(page: Page, from: number[], to: number[]) {
  const box = (await page.getByRole('img', { name: '體重線圖' }).boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const points = (ratios: number[]) =>
    ratios.map((ratio, id) => ({ id, x: box.x + box.width * ratio, y: box.y + 60 }));
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
  for (let step = 1; step <= 5; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: points(from.map((start, i) => start + ((to[i]! - start) * step) / 5)),
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('歷史頁的線圖與月曆', () => {
  test('切換看法時篩選不變,重新整理後還在', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history');
    await button(page, '排便').click();
    for (const view of ['線圖', '月曆', '列表', '月曆']) {
      await button(page, view).click();
      await expect(button(page, view)).toHaveAttribute('aria-pressed', 'true');
      await expect(button(page, '排便')).toHaveAttribute('aria-pressed', 'true');
    }
    await page.reload();
    await expect(button(page, '月曆')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, '排便')).toHaveAttribute('aria-pressed', 'true');
    await button(page, '驗血').click();
    for (const view of ['列表', '線圖', '月曆']) {
      await button(page, view).click();
      await expect(page.getByRole('link', { name: '請 AI 給建議' })).toBeVisible();
    }
  });

  test('3 種期間、顏色點、只打一次 timeline、沒有橫向捲動', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    const calls: string[] = [];
    page.on('requestfinished', (request) => {
      if (request.method() === 'GET' && new URL(request.url()).pathname.endsWith('/timeline')) calls.push(request.url());
    });
    await page.clock.setFixedTime(NOW);
    await openBuiltApp(page, '/history?view=chart');
    await expect(range(page)).toHaveText('2026-11-22 至 2026-12-21');
    await expect(dot(page, 'bowel', '2026-12-21')).toHaveAttribute('fill', '#b45309');
    await expect(dot(page, 'vomit', '2026-12-10')).toHaveAttribute('fill', '#16a34a');
    await expect(dot(page, 'bowel', '2026-12-10')).toHaveCount(0);
    await expect(dot(page, 'vomit', '2026-12-21')).toHaveCount(0);
    await button(page, '3 個月').click();
    await expect(range(page)).toHaveText('2026-09-23 至 2026-12-21');
    await button(page, '1 年').click();
    await expect(range(page)).toHaveText('2025-12-22 至 2026-12-21');
    expect(calls).toHaveLength(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await button(page, '嘔吐').click();
    await expect(page.locator('svg circle[data-type="bowel"]')).toHaveCount(0);
    await expect(dot(page, 'vomit', '2026-12-10')).toHaveCount(1);
    await expect(page.getByTestId('weight-line')).toHaveAttribute('opacity', '0.15');
  });

  test('雙指縮放與單指拖曳改變日期範圍', async ({ signedInPage: page, session }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2025-06-01'), isAbnormal: false });
    await open(page, '/history?view=chart');
    const initial = '2026-11-22 至 2026-12-21';
    await expect(range(page)).toHaveText(initial);
    await touch(page, [0.6], [0.2]);
    await expect(range(page)).toHaveText(initial);
    await touch(page, [0.3], [0.7]);
    await expect(range(page)).not.toHaveText(initial);
    expect((await range(page).innerText()).slice(-10) < '2026-12-21').toBe(true);
    await touch(page, [0.4, 0.6], [0.1, 0.9]);
    const days = async () => {
      const [from, to] = (await range(page).innerText()).split(' 至 ');
      return (Date.parse(to!) - Date.parse(from!)) / 86_400_000 + 1;
    };
    await expect.poll(days).toBeLessThan(20);
    await touch(page, [0.1, 0.9], [0.49, 0.51]);
    await touch(page, [0.1, 0.9], [0.49, 0.51]);
    await expect.poll(days).toBeGreaterThan(300);
    await expect.poll(days).toBeLessThanOrEqual(366);
    expect((await range(page).innerText()).slice(-10) <= '2026-12-21').toBe(true);
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
    await button(page, '1 年').click();
    await touch(page, [0.2], [0.9]);
    await expect.poll(async () => (await range(page).innerText()) < '2025-12-01').toBe(true);
    await expect(dot(page, 'bowel', '2025-06-01')).toHaveCount(1);
    await expect(page.getByText('載入失敗')).toHaveCount(0);
  });

  test('縮放與拖曳後,4 個日期跟著期間文字變', async ({ signedInPage: page, session }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2025-06-01'), isAbnormal: false });
    await open(page, '/history?view=chart');
    const ticks = page.getByTestId('chart-tick');
    await expect(ticks).toHaveText(['11/22', '12/02', '12/12', '12/21']);
    const expected = async () => {
      const [from, to] = (await range(page).innerText()).split(' 至 ');
      const label = (day: string) => day.slice(5).replace('-', '/');
      return [label(from!), label(to!)];
    };
    for (const [start, end] of [
      [[0.3], [0.7]],
      [[0.4, 0.6], [0.2, 0.8]],
      [[0.2, 0.8], [0.4, 0.6]],
    ] as const) {
      const before = await ticks.allTextContents();
      await touch(page, [...start], [...end]);
      await expect.poll(() => ticks.allTextContents()).not.toEqual(before);
      const after = await ticks.allTextContents();
      expect([after[0], after[3]]).toEqual(await expected());
      expect(new Set(after).size).toBe(4);
      expect(await range(page).innerText()).not.toContain('至 2026-12-21');
    }
  });

  test('390px 寬時 3 種期間的 4 個日期不重疊、不超出圖', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/history?view=chart');
    for (const name of ['1 個月', '3 個月', '1 年']) {
      await button(page, name).click();
      await expect(page.getByTestId('chart-tick')).toHaveCount(4);
      const chart = (await page.getByRole('img', { name: '體重線圖' }).boundingBox())!;
      let previousRight = chart.x;
      for (const tick of await page.getByTestId('chart-tick').all()) {
        const box = (await tick.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(previousRight);
        expect(box.y + box.height).toBeLessThanOrEqual(chart.y + chart.height);
        previousRight = box.x + box.width;
      }
      expect(previousRight).toBeLessThanOrEqual(chart.x + chart.width);
    }
  });

  test('拖到以前後按期間按鈕回到今天,選的那一天不變', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2025-06-01'), isAbnormal: false });
    await open(page, '/history?view=chart&day=2026-12-10');
    const lastDay = async () => (await range(page).innerText()).slice(-10);
    for (const name of ['1 個月', '3 個月', '1 年', '1 年']) {
      await touch(page, [0.3], [0.7]);
      await expect.poll(lastDay).not.toBe('2026-12-21');
      await button(page, name).click();
      await expect.poll(lastDay).toBe('2026-12-21');
      await expect(records(page)).toContainText('毛球');
    }
  });

  test('線圖點某一天,進詳情返回後期間與那一天不變', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history?view=chart');
    await button(page, '3 個月').click();
    await tapDay(page, 'vomit', '2026-12-10');
    await expect(records(page)).toHaveCount(1);
    await expect(records(page)).toContainText('毛球');
    await records(page).click();
    await expect(page).toHaveURL(/\/vomit\//);
    await page.goBack();
    await expect(range(page)).toHaveText('2026-09-23 至 2026-12-21');
    await expect(records(page)).toContainText('毛球');
  });

  test('月曆點某一天、返回、換月、異常紅底', async ({ signedInPage: page, session }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2026-11-30'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at('2026-11-05'), isAbnormal: false });
    await open(page, '/history?view=calendar');
    const day = (value: string) => page.locator(`button[data-day="${value}"]`);
    await expect(day('2026-12-21')).toHaveClass(/bg-red-100/);
    await expect(day('2026-12-01')).not.toHaveClass(/bg-red-100/);
    await expect(day('2026-12-10').locator('[data-type="vomit"]')).toHaveCount(1);
    await expect(day('2026-12-11').locator('[data-type]')).toHaveCount(0);
    await expect(day('2026-12-22')).toBeDisabled();
    await expect(button(page, '下個月')).toBeDisabled();
    await button(page, '上個月').click();
    await expect(page.getByText('2026 年 11 月')).toBeVisible();
    await expect(day('2026-11-30')).toHaveAttribute('aria-pressed', 'true');
    await expect(records(page)).toHaveCount(1);
    await expect(button(page, '上個月')).toBeDisabled();
    await expect(day('2026-11-04')).toBeDisabled();
    await expect(day('2026-11-05')).toBeEnabled();
    await day('2026-11-15').click();
    await expect(page.getByText('這天沒有紀錄')).toBeVisible();
    await page.reload();
    await expect(page.getByText('2026 年 11 月')).toBeVisible();
    await expect(day('2026-11-15')).toHaveAttribute('aria-pressed', 'true');
    await button(page, '下個月').click();
    await expect(day('2026-12-21')).toHaveAttribute('aria-pressed', 'true');
    await day('2026-12-01').click();
    await expect(records(page)).toHaveCount(1);
    await expect(records(page)).toContainText('07:00');
    await records(page).click();
    await expect(page).toHaveURL(/\/bowel\//);
    await page.goBack();
    await expect(day('2026-12-01')).toHaveAttribute('aria-pressed', 'true');
    await expect(records(page)).toHaveCount(1);
  });

  test('期間外的那一天遇到查詢失敗時,仍看得到錯誤與重試', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2026-11-05'), isAbnormal: false });
    await page.route(/\/timeline\?.*from=2026-11-01/, (route) => route.fulfill({ status: 500 }));
    await open(page, '/history?view=calendar');
    await button(page, '上個月').click();
    await expect(page.getByText('載入失敗')).toBeVisible();
    await expect(button(page, '點擊重試')).toBeVisible();
  });

  test('舊網址導到對的看法與篩選,沒有體重時其他點照樣顯示', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/weight/chart');
    await expect(page).toHaveURL(/\/history\?view=chart&type=weight$/);
    await expect(button(page, '體重')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/bowel/calendar');
    await expect(page).toHaveURL(/\/history\?view=calendar&type=bowel$/);
    await expect(button(page, '月曆')).toHaveAttribute('aria-pressed', 'true');
    await page.goto('/history?view=chart');
    await expect(dot(page, 'bowel', '2026-12-21')).toBeVisible();
    await expect(dot(page, 'vomit', '2026-12-10')).toBeVisible();
  });

  test('網址的期間超出範圍時收回限制內,期間外的那一天不顯示紀錄', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/history?view=chart&span=1000&end=1000000000&day=2020-01-01');
    await expect(range(page)).toHaveText('2025-12-22 至 2026-12-21');
    await expect(dot(page, 'vomit', '2026-12-10')).toBeVisible();
    await expect(page.getByRole('region', { name: '當天紀錄' })).toHaveCount(0);
    await page.goto('/history?view=chart&end=-1000000000');
    await expect(range(page)).toHaveText('1970-01-01 至 1970-01-30');
  });
});
