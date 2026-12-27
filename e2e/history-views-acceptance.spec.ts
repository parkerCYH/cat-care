import { randomUUID } from 'node:crypto';
import type { Page, Request } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat } from './support/api';
import { PREVIEW_URL } from './support/local-api';

test.use({ timezoneId: 'Asia/Taipei' });

const NOW = new Date('2026-12-21T12:00:00+08:00');
const COLORS = {
  bowel: ['#b45309', 'rgb(180, 83, 9)'],
  vomit: ['#16a34a', 'rgb(22, 163, 74)'],
  fluid: ['#2563eb', 'rgb(37, 99, 235)'],
  bloodwork: ['#9333ea', 'rgb(147, 51, 234)'],
} as const;
const WEIGHT_RGB = 'rgb(17, 24, 39)';
const DOT_TYPES = ['bowel', 'vomit', 'fluid', 'bloodwork'] as const;

const at = (day: string, time = '07:00') => new Date(`${day}T${time}:00+08:00`).toISOString();
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const range = (page: Page) => page.getByTestId('chart-range');
const region = (page: Page) => page.getByRole('region', { name: '當天紀錄' });
const records = (page: Page) => region(page).getByRole('link');
const chart = (page: Page) => page.getByRole('img', { name: '體重線圖' });
const dot = (page: Page, type: string, day: string) =>
  page.locator(`svg circle[data-type="${type}"][data-day="${day}"]`);
const calendarDay = (page: Page, day: string) => page.locator(`button[data-day="${day}"]`);

async function seed(session: HousePlayerSession) {
  const cat = await createCat(session, `驗收看法-${randomUUID().slice(0, 8)}`);
  const post = (path: string, body: unknown) =>
    apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/${path}`, body);
  await post('bowel-movements', { recordedAt: at('2026-12-21', '07:05'), isAbnormal: true });
  await post('vomit-records', { recordedAt: at('2026-12-21', '07:04'), vomitType: 'bile' });
  await post('fluid-injections', {
    injectedAt: at('2026-12-21', '07:03'),
    site: 'right',
    fluidType: 'normalSaline',
    volumeMl: 90,
  });
  await post('bloodwork-records', { recordedAt: at('2026-12-21', '07:01'), crea: 1.5 });
  for (const [day, weightGrams] of [
    ['2026-12-05', 4000],
    ['2026-12-15', 4200],
    ['2026-12-21', 4300],
  ] as const) {
    await post('weight-records', { measuredAt: at(day, '07:02'), weightGrams, method: 'catScale' });
  }
  await post('vomit-records', { recordedAt: at('2026-11-15'), vomitType: 'hairball' });
  return cat;
}

async function trackTimeline(page: Page) {
  const calls: string[] = [];
  const log: string[] = [];
  const startedAt = Date.now();
  let loads = 0;
  const note = (line: string) => log.push(`${Date.now() - startedAt}ms ${line}`);
  const noteApi = (request: Request, event: string) => {
    const { pathname, search } = new URL(request.url());
    if (pathname.startsWith('/api/')) note(`${event} ${request.method()} ${pathname}${search}`);
  };
  page.on('request', (request) => noteApi(request, '送出'));
  page.on('response', (response) => noteApi(response.request(), `回應 ${response.status()}`));
  page.on('requestfailed', (request) => noteApi(request, `失敗 ${request.failure()?.errorText}`));
  page.on('requestfinished', (request) => {
    noteApi(request, '完成');
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname.endsWith('/timeline')) calls.push(url.search);
  });
  page.on('domcontentloaded', () => note(`頁面載入第 ${++loads} 次`));
  page.on('console', (message) => note(`console.${message.type()} ${message.text()}`));
  page.on('pageerror', (error) => note(`pageerror ${error.message}`));
  await page.addInitScript(() => {
    for (const type of ['online', 'offline']) {
      window.addEventListener(type, () => console.info(`window ${type}`));
    }
  });
  return { calls, report: () => `頁面載入 ${loads} 次\n${log.join('\n')}` };
}

async function open(page: Page, path: string) {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
}

async function openBuiltApp(page: Page, path: string) {
  await open(page, `${PREVIEW_URL}${path}`);
}

async function tapDay(page: Page, type: string, day: string) {
  const target = (await dot(page, type, day).boundingBox())!;
  await page.touchscreen.tap(target.x + target.width / 2, target.y + target.height / 2);
}

async function drag(page: Page, from: number, to: number) {
  const box = (await chart(page).boundingBox())!;
  const session = await page.context().newCDPSession(page);
  const point = (ratio: number) => [{ id: 0, x: box.x + box.width * ratio, y: box.y + 60 }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(from) });
  for (let step = 1; step <= 5; step++) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: point(from + ((to - from) * step) / 5),
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function pinch(page: Page, from: number[], to: number[]) {
  const box = (await chart(page).boundingBox())!;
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

async function spanDays(page: Page) {
  const [from, to] = (await range(page).innerText()).split(' 至 ');
  return (Date.parse(to!) - Date.parse(from!)) / 86_400_000 + 1;
}

const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('歷史頁看法驗收:觸控裝置', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('線圖的體重線、下緣分列的顏色點與圖例', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history?view=chart');

    const line = page.getByTestId('weight-line');
    await expect(line).toHaveAttribute('opacity', '1');
    await expect(line.locator('circle')).toHaveCount(3);
    const points = (await line.locator('polyline').getAttribute('points'))!
      .split(' ')
      .map((point) => point.split(',').map(Number));
    expect(points).toHaveLength(3);
    expect(points[0]![0]!).toBeLessThan(points[1]![0]!);
    expect(points[1]![0]!).toBeLessThan(points[2]![0]!);
    expect(points[0]![1]!).toBeGreaterThan(points[1]![1]!);
    expect(points[1]![1]!).toBeGreaterThan(points[2]![1]!);

    const rows: number[] = [];
    for (const type of DOT_TYPES) {
      await expect(dot(page, type, '2026-12-21')).toHaveAttribute('fill', COLORS[type][0]);
      await expect(dot(page, type, '2026-12-20')).toHaveCount(0);
      rows.push(Number(await dot(page, type, '2026-12-21').getAttribute('cy')));
    }
    expect(new Set(rows).size).toBe(4);
    expect(Math.min(...rows)).toBeGreaterThan(Math.max(...points.map((point) => point[1]!)));

    const legend = page.getByRole('list', { name: '圖例' });
    await expect(legend.getByRole('listitem')).toHaveText(['體重', '排便', '嘔吐', '點滴', '驗血']);
    await expect(legend.locator('li > span')).toHaveCount(5);
    for (const [index, rgb] of [WEIGHT_RGB, ...DOT_TYPES.map((type) => COLORS[type][1])].entries()) {
      await expect(legend.locator('li > span').nth(index)).toHaveCSS('background-color', rgb);
    }
  });

  test('月曆的顏色點、圖例與沒有紀錄的日子', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history?view=calendar');

    for (const type of DOT_TYPES) {
      await expect(calendarDay(page, '2026-12-21').locator(`[data-type="${type}"]`)).toHaveCSS(
        'background-color',
        COLORS[type][1],
      );
    }
    await expect(calendarDay(page, '2026-12-21').locator('[data-type="weight"]')).toHaveCSS(
      'background-color',
      WEIGHT_RGB,
    );
    await expect(calendarDay(page, '2026-12-05').locator('[data-type]')).toHaveCount(1);
    await expect(calendarDay(page, '2026-12-05').locator('[data-type="weight"]')).toHaveCount(1);
    await expect(calendarDay(page, '2026-12-20').locator('[data-type]')).toHaveCount(0);
    await expect(calendarDay(page, '2026-12-21')).toHaveCSS('background-color', 'rgb(254, 226, 226)');
    await expect(page.getByRole('list', { name: '圖例' }).getByRole('listitem')).toHaveText([
      '排便',
      '嘔吐',
      '點滴',
      '體重',
      '驗血',
    ]);
    await expect(page.getByText('紅底表示當天有排便異常')).toBeVisible();
  });

  for (const view of ['chart', 'calendar']) {
    test(`${view} 選定那一天列出全部紀錄,篩選後只列該類型`, async ({
      signedInPage: page,
      session,
    }) => {
      await seed(session);
      await open(page, `/history?view=${view}`);
      await expect(records(page)).toHaveCount(5);
      for (const [name, path] of [
        ['排便', 'bowel'],
        ['嘔吐', 'vomit'],
        ['點滴', 'fluid-injection'],
        ['體重', 'weight'],
        ['驗血', 'bloodwork'],
      ]) {
        await button(page, name!).click();
        await expect(records(page)).toHaveCount(1);
        await expect(records(page)).toHaveAttribute('href', new RegExp(`^/${path}/`));
      }
    });
  }

  test('5 種紀錄點進詳情再返回,看法、期間、選的那一天不變', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    for (const view of ['chart', 'calendar']) {
      await open(page, `/history?view=${view}&day=2026-12-21${view === 'chart' ? '&span=90' : ''}`);
      await expect(records(page)).toHaveCount(5);
      const url = page.url();
      for (let index = 0; index < 5; index++) {
        const link = records(page).nth(index);
        const href = (await link.getAttribute('href'))!;
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await page.goBack();
        await expect(page).toHaveURL(url);
        await expect(records(page)).toHaveCount(5);
      }
    }
  });

  test('拖曳與縮放後的期間,進詳情返回與重新整理都還在', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/history?view=chart&type=vomit');
    await expect(range(page)).toHaveText('2026-11-22 至 2026-12-21');
    await drag(page, 0.3, 0.6);
    await expect(range(page)).not.toHaveText('2026-11-22 至 2026-12-21');
    await expect(page).toHaveURL(/end=/);
    const moved = await range(page).innerText();
    await tapDay(page, 'vomit', '2026-11-15');
    await expect(records(page)).toHaveCount(1);
    await records(page).click();
    await expect(page).toHaveURL(/\/vomit\//);
    await page.goBack();
    await expect(range(page)).toHaveText(moved);
    await expect(records(page)).toContainText('毛球');
    await page.reload();
    await expect(range(page)).toHaveText(moved);
    await expect(button(page, '線圖')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, '嘔吐')).toHaveAttribute('aria-pressed', 'true');
    await expect(records(page)).toContainText('毛球');

    await drag(page, 0.9, 0.1);
    await expect.poll(async () => (await range(page).innerText()).slice(-10)).toBe('2026-12-21');
    await drag(page, 0.9, 0.1);
    await expect(range(page)).toHaveText(/至 2026-12-21$/);
  });

  test('月曆換到上個月後點一天,進詳情返回時月份與那一天不變', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/history?view=calendar&type=vomit');
    await button(page, '上個月').click();
    await calendarDay(page, '2026-11-15').click();
    await records(page).click();
    await expect(page).toHaveURL(/\/vomit\//);
    await page.goBack();
    await expect(page.getByText('2026 年 11 月')).toBeVisible();
    await expect(calendarDay(page, '2026-11-15')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, '嘔吐')).toHaveAttribute('aria-pressed', 'true');
    await expect(records(page)).toContainText('毛球');
    await button(page, '下個月').click();
    await expect(page.getByText('2026 年 12 月')).toBeVisible();
    await expect(button(page, '下個月')).toBeDisabled();
  });

  test('網址帶未來的月份時停在本月', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history?view=calendar&month=2027-03');
    await expect(page.getByText('2026 年 12 月')).toBeVisible();
    await expect(button(page, '下個月')).toBeDisabled();
  });

  for (const view of ['chart', 'calendar']) {
    test(`${view} 顯示一段期間只呼叫一次 timeline`, async ({ signedInPage: page, session }) => {
      await seed(session);
      const { calls, report } = await trackTimeline(page);
      await openBuiltApp(page, `/history?view=${view}`);
      await expect(records(page)).toHaveCount(5);
      await page.waitForLoadState('networkidle');
      expect(calls, report()).toHaveLength(1);
      if (view === 'calendar') {
        await button(page, '上個月').click();
        await expect(calendarDay(page, '2026-11-15').locator('[data-type]')).toHaveCount(1);
        await page.waitForLoadState('networkidle');
        expect(calls, report()).toHaveLength(2);
      }
    });
  }

  test('三種看法在 390px 寬都沒有橫向捲動', async ({ signedInPage: page, session }) => {
    await seed(session);
    for (const view of ['list', 'chart', 'calendar']) {
      await open(page, `/history?view=${view}&type=bloodwork`);
      await expect(page.getByRole('link', { name: /驗血紀錄/ })).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await button(page, '全部').click();
      await expect(page.getByRole('link', { name: /驗血紀錄/ })).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: test.info().outputPath(`${view}.png`), fullPage: true });
    }
  });

  test('點某一天、拖曳線圖後,頁面停在原本的捲動位置', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await seed(session);
    for (let index = 0; index < 8; index++) {
      await createBowel(session, cat.id, {
        recordedAt: at('2026-12-21', `08:0${index}`),
        isAbnormal: false,
      });
    }
    const scrollY = () => page.evaluate(() => window.scrollY);
    const scrollDown = async () => {
      await expect(records(page)).toHaveCount(13);
      await page.evaluate(() => window.scrollTo(0, 150));
      await expect.poll(scrollY).toBe(150);
    };

    await open(page, '/history?view=calendar');
    await scrollDown();
    await calendarDay(page, '2026-12-21').tap();
    await expect(page).toHaveURL(/day=2026-12-21/);
    await expect.soft.poll(scrollY, { message: '月曆點某一天後的 scrollY' }).toBe(150);

    await open(page, '/history?view=chart');
    await scrollDown();
    await tapDay(page, 'vomit', '2026-12-21');
    await expect(page).toHaveURL(/day=2026-12-21/);
    await expect.soft.poll(scrollY, { message: '線圖點某一天後的 scrollY' }).toBe(150);

    await scrollDown();
    await drag(page, 0.3, 0.6);
    await expect(page).toHaveURL(/end=/);
    await expect.soft.poll(scrollY, { message: '線圖拖曳放手後的 scrollY' }).toBe(150);
  });

  test('雙指縮到最遠剛好是到今天為止的 1 年', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/history?view=chart');
    await expect(records(page)).toHaveCount(5);
    await pinch(page, [0.1, 0.9], [0.49, 0.51]);
    await expect.poll(() => spanDays(page)).toBe(365);
    await expect(range(page)).toHaveText('2025-12-22 至 2026-12-21');
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBe(1);
  });

  test('拖到已載入期間以外,只為新期間多呼叫一次 timeline 並顯示更早的點', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await seed(session);
    await createBowel(session, cat.id, { recordedAt: at('2025-06-01'), isAbnormal: false });
    const { calls, report } = await trackTimeline(page);
    await openBuiltApp(page, '/history?view=chart');
    await expect(records(page)).toHaveCount(5);
    await button(page, '1 年').click();
    await expect(range(page)).toHaveText('2025-12-22 至 2026-12-21');
    await page.waitForLoadState('networkidle');
    expect(calls, report()).toHaveLength(1);
    await drag(page, 0.2, 0.9);
    await expect(dot(page, 'bowel', '2025-06-01')).toHaveCount(1);
    await page.waitForLoadState('networkidle');
    expect(calls, report()).toHaveLength(2);
    expect(new URL(page.url()).searchParams.get('span')).toBe('365');
  });

  test('漢堡選單只留歷史紀錄', async ({ signedInPage: page, session }) => {
    await seed(session);
    await open(page, '/');
    await button(page, '開啟選單').click();
    await expect(page.getByRole('link', { name: '歷史紀錄', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /排便歷史|體重歷史|點滴歷史|驗血歷史|圖表|日曆|月曆/ })).toHaveCount(0);
  });
});

test.describe('歷史頁看法驗收:桌面滾輪', () => {
  test.use({ viewport: { width: 1000, height: 500 } });

  test('滾輪改時間尺度,限制在 1 年內且不超過今天,頁面不捲動', async ({
    signedInPage: page,
    session,
  }) => {
    await seed(session);
    await open(page, '/history?view=chart');
    await expect(records(page)).toHaveCount(5);
    await chart(page).scrollIntoViewIfNeeded();
    const box = (await chart(page).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, Math.max(box.y + 20, 100));
    const scrollY = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, -300);
    await expect.poll(() => spanDays(page)).toBeLessThan(25);
    await expect(page).toHaveURL(/span=/);
    for (let turn = 0; turn < 4; turn++) await page.mouse.wheel(0, 1000);
    await expect.poll(() => spanDays(page)).toBe(365);
    await expect(range(page)).toHaveText(/至 2026-12-21$/);
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
  });
});
