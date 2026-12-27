import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createCat } from './support/api';

test.use({ timezoneId: 'Asia/Taipei', viewport: { width: 390, height: 844 } });

const rows = (page: Page) => page.locator('main section li a');
const headings = (page: Page) => page.locator('main section h2');
const timelinePattern = '**/api/v1/cat-care/cats/*/timeline*';
const tag = () => randomUUID().slice(0, 8);
const actions = [
  ['排便', '/bowel/new'],
  ['嘔吐', '/vomit/new'],
  ['點滴', '/fluid-injection/new'],
  ['體重', '/weight/new'],
  ['驗血拍照', '/bloodwork/photo'],
  ['驗血手動', '/bloodwork/new'],
] as const;

function taipeiDate(daysAgo: number): string {
  return new Date(Date.now() + 8 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

function at(daysAgo: number, time: string): string {
  return new Date(`${taipeiDate(daysAgo)}T${time}+08:00`).toISOString();
}

function post(session: HousePlayerSession, catId: string, path: string, body: unknown) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/${path}`, body);
}

async function goHome(page: Page) {
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('link', { name: '首頁', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

function created(page: Page, path: string) {
  return page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith(`/${path}`),
  );
}

function failTimeline(page: Page) {
  return page.route(timelinePattern, (route) => route.fulfill({ status: 500, json: {} }));
}

async function openFailedHome(page: Page) {
  await page.goto('/');
  await expect(page.getByText('載入失敗')).toBeVisible();
  await expect(page.getByRole('button', { name: '點擊重試' })).toBeVisible();
}

test.describe('首頁驗收', () => {
  test('5 種紀錄的列各自進到該筆詳情頁,列的內容跟歷史頁一樣', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `詳情-${tag()}`);
    const records = [
      ['排便', 'bowel', await post(session, cat.id, 'bowel-movements', { recordedAt: at(1, '10:05:00'), stoolType: 'hard', isAbnormal: false })],
      ['嘔吐', 'vomit', await post(session, cat.id, 'vomit-records', { recordedAt: at(1, '10:04:00'), vomitType: 'bile' })],
      ['點滴', 'fluid-injection', await post(session, cat.id, 'fluid-injections', { injectedAt: at(1, '10:03:00'), site: 'right', fluidType: 'normalSaline', volumeMl: 90 })],
      ['體重', 'weight', await post(session, cat.id, 'weight-records', { measuredAt: at(1, '10:02:00'), weightGrams: 5120, method: 'catScale' })],
      ['驗血', 'bloodwork', await post(session, cat.id, 'bloodwork-records', { recordedAt: at(1, '10:01:00'), crea: 1.5 })],
    ] as const;

    await page.goto('/');
    await expect(rows(page)).toHaveCount(5);
    const homeTexts = await rows(page).allInnerTexts();
    const homeClass = await rows(page).first().getAttribute('class');

    for (const [index, [label, path, record]] of records.entries()) {
      await page.goto('/');
      await expect(rows(page).nth(index).getByRole('img', { name: label })).toBeVisible();
      await rows(page).nth(index).click();
      await expect(page).toHaveURL(new RegExp(`/${path}/${record.id}$`));
      await expect(page.getByRole('button', { name: path === 'bloodwork' ? '取得建議' : '刪除' })).toBeVisible();
    }

    await page.goto('/history');
    await expect(rows(page)).toHaveCount(5);
    expect(await rows(page).allInnerTexts()).toEqual(homeTexts);
    expect(await rows(page).first().getAttribute('class')).toBe(homeClass);
  });

  test('台北時間的日界線:昨天 00:00 起算,前天 23:59 不在;分組標題帶日期', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `界線-${tag()}`);
    const fluid = (injectedAt: string, volumeMl: number) =>
      post(session, cat.id, 'fluid-injections', { injectedAt, site: 'left', fluidType: 'normalSaline', volumeMl });
    await fluid(at(0, '00:00:00'), 201);
    await fluid(at(1, '23:59:59'), 202);
    await fluid(at(1, '00:00:00'), 203);
    await fluid(at(2, '23:59:59'), 204);

    await page.goto('/');
    await expect(headings(page)).toHaveText([`今天 ${taipeiDate(0)}`, `昨天 ${taipeiDate(1)}`]);
    await expect(rows(page)).toHaveText([/201 ml/, /202 ml/, /203 ml/]);
    await expect(page.locator('main section').nth(0).locator('li a')).toHaveText([/201 ml/]);
    await expect(page.getByText('204 ml')).toHaveCount(0);
  });

  test('只有昨天有紀錄時,今天那組顯示當天無紀錄,不顯示兩天都空的說明', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `昨天-${tag()}`);
    await post(session, cat.id, 'vomit-records', { recordedAt: at(1, '12:00:00'), vomitType: 'bile' });
    await page.goto('/');
    await expect(page.locator('main section').nth(0)).toContainText('當天無紀錄');
    await expect(page.locator('main section').nth(1).locator('li a')).toHaveCount(1);
    await expect(page.getByText('今天和昨天還沒有紀錄')).toHaveCount(0);
  });

  test('只有前天以前的紀錄時顯示一句說明,舊的大按鈕與摘要卡不在', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `空白-${tag()}`);
    await post(session, cat.id, 'vomit-records', { recordedAt: at(2, '12:00:00'), vomitType: 'bile' });
    await page.goto('/');
    await expect(page.getByText('今天和昨天還沒有紀錄')).toBeVisible();
    await expect(rows(page)).toHaveCount(0);
    await expect(headings(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /記一筆|拍照辨識驗血報告|手動填寫驗血報告/ })).toHaveCount(0);
    await expect(page.getByText(/最近紀錄|尚無.+紀錄/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: '看全部歷史' })).toBeVisible();
  });

  test('在 app 內新增 5 種紀錄後回首頁(不重新整理),看得到那一筆', async ({
    signedInPage: page,
    session,
  }) => {
    await createCat(session, `新增-${tag()}`);
    await page.goto('/');
    await expect(page.getByText('今天和昨天還沒有紀錄')).toBeVisible();
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));

    const save = async (path: string) => {
      const response = created(page, path);
      await page.getByRole('button', { name: '儲存' }).click();
      await response;
    };
    const check = async (count: number, label: string) => {
      await expect(page).toHaveURL(/\/$/);
      await expect(rows(page)).toHaveCount(count);
      await expect(rows(page).getByRole('img', { name: label })).toHaveCount(1);
    };

    await page.getByRole('link', { name: '排便', exact: true }).click();
    await save('bowel-movements');
    await check(1, '排便');

    await page.getByRole('link', { name: '嘔吐', exact: true }).click();
    await page.getByLabel('型態').selectOption('hairball');
    await save('vomit-records');
    await check(2, '嘔吐');

    await page.getByRole('link', { name: '點滴', exact: true }).click();
    await page.getByRole('button', { name: '左側' }).click();
    await page.getByRole('spinbutton').fill('111');
    await page.locator('select[name="fluidType"]').selectOption('normalSaline');
    await save('fluid-injections');
    await check(3, '點滴');

    await page.getByRole('link', { name: '體重', exact: true }).click();
    await page.getByRole('spinbutton').fill('4.56');
    await save('weight-records');
    await check(4, '體重');

    await page.getByRole('link', { name: '驗血手動', exact: true }).click();
    await save('bloodwork-records');
    await expect(page).toHaveURL(/\/bloodwork\/(?!new)[^/]+$/);
    await goHome(page);
    await check(5, '驗血');

    expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
  });

  test('體重儲存的回應較慢時,回首頁後仍看得到那一筆', async ({ signedInPage: page, session }) => {
    await createCat(session, `慢網路-${tag()}`);
    await page.route('**/weight-records', async (route) => {
      if (route.request().method() === 'POST') {
        await new Promise((resolve) => setTimeout(resolve, 1_500));
      }
      await route.continue();
    });
    await page.goto('/');
    await page.getByRole('link', { name: '體重', exact: true }).click();
    await page.getByRole('spinbutton').fill('4.56');
    const response = created(page, 'weight-records');
    await page.getByRole('button', { name: '儲存' }).click();
    expect((await response).ok()).toBe(true);
    await expect(page).toHaveURL(/\/$/);
    await expect(rows(page)).toContainText(['4.56kg']);
  });

  test('首頁首次載入還沒回來時體重才寫入成功,最後仍看得到那一筆', async ({
    signedInPage: page,
    session,
  }) => {
    await createCat(session, `首載中-${tag()}`);
    const staleFetched = Promise.withResolvers<void>();
    const written = Promise.withResolvers<void>();
    let saved = false;
    let callsAfterSave = 0;
    await page.route(timelinePattern, async (route) => {
      if (saved) {
        callsAfterSave += 1;
        return route.continue();
      }
      const response = await route.fetch();
      staleFetched.resolve();
      await written.promise;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      await route.fulfill({ response }).catch(() => {});
    });
    await page.route('**/weight-records', async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      await staleFetched.promise;
      const response = await route.fetch();
      saved = true;
      await route.fulfill({ response });
    });

    await page.goto('/weight/new');
    await page.getByRole('spinbutton').fill('4.56');
    const response = created(page, 'weight-records');
    await page.getByRole('button', { name: '儲存' }).click();
    expect((await response).ok()).toBe(true);
    written.resolve();

    await expect(page).toHaveURL(/\/$/);
    await expect(rows(page)).toContainText(['4.56kg']);
    expect(callsAfterSave).toBe(1);
  });

  for (const [name, path] of actions) {
    test(`載入失敗時「${name}」按鈕能按`, async ({ signedInPage: page, session }) => {
      await createCat(session, `失敗-${tag()}`);
      await failTimeline(page);
      await openFailedHome(page);
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }

  test('載入失敗時看全部歷史能進,重試後列出紀錄', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `失敗-${tag()}`);
    await post(session, cat.id, 'bowel-movements', { recordedAt: at(0, '00:00:00'), stoolType: 'soft', isAbnormal: false });
    await failTimeline(page);
    await openFailedHome(page);
    await page.getByRole('link', { name: '看全部歷史' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await openFailedHome(page);
    await page.unroute(timelinePattern);
    await page.getByRole('button', { name: '點擊重試' }).click();
    await expect(rows(page)).toContainText(['偏軟']);
  });

  test('390px 寬、長文字紀錄下沒有橫向捲動,按鈕排成 2 排各 3 顆、各自進到記錄頁', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `很長的貓名${'喵'.repeat(20)}${tag()}`);
    const long = '很長的自訂內容'.repeat(6);
    await page.goto('/');
    await expect(page.getByRole('link', { name: '嘔吐', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);
    await post(session, cat.id, 'vomit-records', { recordedAt: at(0, '00:00:00'), vomitType: 'other', vomitTypeOther: long });
    await post(session, cat.id, 'fluid-injections', { injectedAt: at(1, '12:00:00'), site: 'other', siteOther: long, fluidType: 'normalSaline', volumeMl: 100 });
    await page.goto('/');
    await expect(rows(page)).toHaveCount(2);
    const boxes = [];
    for (const [name] of actions) {
      boxes.push((await page.getByRole('link', { name, exact: true }).boundingBox())!);
    }
    const tops = boxes.map((box) => Math.round(box.y));
    expect(new Set(tops).size).toBe(2);
    expect(new Set(tops.slice(0, 3)).size).toBe(1);
    expect(new Set(tops.slice(3)).size).toBe(1);
    expect(tops[3]).toBeGreaterThan(tops[0]);
    expect(new Set(boxes.map((box) => Math.round(box.x))).size).toBe(3);
    for (const box of boxes) {
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);

    for (const [name, path] of actions) {
      await page.goto('/');
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });

  test('還沒有貓咪時按新增貓咪進到新增頁', async ({ signedInPage: page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '+ 新增貓咪' }).click();
    await expect(page).toHaveURL(/\/cats\/new$/);
  });
});
