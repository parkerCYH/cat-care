import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createCat } from './support/api';

test.use({ timezoneId: 'Asia/Taipei', viewport: { width: 390, height: 844 } });

const rows = (page: Page) => page.locator('main section li a');
const tag = () => randomUUID().slice(0, 8);
const actions = [
  '排便',
  '體重',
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
      ['健康檢查', 'bloodwork', await post(session, cat.id, 'bloodwork-records', { recordedAt: at(1, '10:01:00'), crea: 1.5 })],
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
    const addFromMenu = async (label: string, newTitle: string) => {
      await page.getByRole('button', { name: '開啟選單' }).click();
      await page.getByRole('link', { name: label, exact: true }).click();
      await page.getByRole('link', { name: newTitle }).click();
    };
    const check = async (count: number, label: string) => {
      await expect(page).toHaveURL(/\/$/);
      await expect(rows(page)).toHaveCount(count);
      await expect(rows(page).getByRole('img', { name: label })).toHaveCount(1);
    };

    await page.getByRole('link', { name: '排便', exact: true }).click();
    await save('bowel-movements');
    await check(1, '排便');

    await addFromMenu('嘔吐', '記一筆嘔吐');
    await page.getByLabel('型態').selectOption('hairball');
    await save('vomit-records');
    await expect(page).toHaveURL(/\/vomit$/);
    await goHome(page);
    await check(2, '嘔吐');

    await addFromMenu('點滴', '記一筆點滴');
    await page.getByRole('button', { name: '左側' }).click();
    await page.getByRole('spinbutton').fill('111');
    await page.locator('select[name="fluidType"]').selectOption('normalSaline');
    await save('fluid-injections');
    await expect(page).toHaveURL(/\/fluid-injection$/);
    await goHome(page);
    await check(3, '點滴');

    await page.getByRole('link', { name: '體重', exact: true }).click();
    await page.getByRole('spinbutton').fill('4.56');
    await save('weight-records');
    await check(4, '體重');

    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('link', { name: '健康檢查', exact: true }).click();
    await page.getByRole('link', { name: '手動填寫' }).click();
    await save('bloodwork-records');
    await expect(page).toHaveURL(/\/bloodwork\/(?!new)[^/]+$/);
    await goHome(page);
    await check(5, '健康檢查');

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

  test('390px 寬、長文字紀錄下沒有橫向捲動,按鈕排成 1 排 2 顆', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `很長的貓名${'喵'.repeat(20)}${tag()}`);
    const long = '很長的自訂內容'.repeat(6);
    await page.goto('/');
    await expect(page.getByRole('link', { name: '排便', exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);
    await post(session, cat.id, 'vomit-records', { recordedAt: at(0, '00:00:00'), vomitType: 'other', vomitTypeOther: long });
    await post(session, cat.id, 'fluid-injections', { injectedAt: at(1, '12:00:00'), site: 'other', siteOther: long, fluidType: 'normalSaline', volumeMl: 100 });
    await page.goto('/');
    await expect(rows(page)).toHaveCount(2);
    const boxes = [];
    for (const name of actions) {
      boxes.push((await page.getByRole('link', { name, exact: true }).boundingBox())!);
    }
    const tops = boxes.map((box) => Math.round(box.y));
    expect(new Set(tops).size).toBe(1);
    expect(new Set(boxes.map((box) => Math.round(box.x))).size).toBe(2);
    for (const box of boxes) {
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    ).toBeLessThanOrEqual(0);

  });
});
