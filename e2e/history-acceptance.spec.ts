import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createBowel, createCat } from './support/api';

test.use({ timezoneId: 'Asia/Taipei' });

const rows = (page: Page) => page.locator('main section li a');
const headings = (page: Page) => page.locator('main section h2');
const timelinePattern = '**/api/v1/cat-care/cats/*/timeline*';

function taipeiDate(daysAgo: number): string {
  return new Date(Date.now() + 8 * 3_600_000 - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

function at(daysAgo: number, time: string): string {
  return new Date(`${taipeiDate(daysAgo)}T${time}:00+08:00`).toISOString();
}

const tag = () => randomUUID().slice(0, 8);

async function seedEach(session: HousePlayerSession, daysAgo: number) {
  const cat = await createCat(session, `驗收-${tag()}`);
  const post = (path: string, body: unknown) =>
    apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/${path}`, body);
  const bowel = await post('bowel-movements', {
    recordedAt: at(daysAgo, '00:05'),
    stoolType: 'hard',
    isAbnormal: false,
  });
  const vomit = await post('vomit-records', { recordedAt: at(daysAgo, '00:04'), vomitType: 'bile' });
  const fluid = await post('fluid-injections', {
    injectedAt: at(daysAgo, '00:03'),
    site: 'right',
    fluidType: 'normalSaline',
    volumeMl: 90,
  });
  const weight = await post('weight-records', {
    measuredAt: at(daysAgo, '00:02'),
    weightGrams: 5120,
    method: 'catScale',
  });
  const bloodwork = await post('bloodwork-records', { recordedAt: at(daysAgo, '00:01'), crea: 1.5 });
  return { cat, bowel, vomit, fluid, weight, bloodwork };
}

async function openHistoryFromMenu(page: Page) {
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('link', { name: '歷史紀錄' }).click();
  await expect(page).toHaveURL(/\/history$/);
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

async function confirmDelete(page: Page) {
  await page.getByRole('button', { name: '刪除' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: '刪除' }).click();
}

test.describe('歷史紀錄驗收', () => {
  test('依日期分組由新到舊,每列有圖示與時間', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `分組-${tag()}`);
    await createBowel(session, cat.id, { recordedAt: at(3, '07:08'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(0, '00:01'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(1, '09:10'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(1, '23:59'), isAbnormal: false });

    await page.goto('/history');
    await expect(headings(page)).toHaveText(['今天', '昨天', taipeiDate(3).replaceAll('-', '/')]);
    await expect(rows(page)).toHaveText([/00:01/, /23:59/, /09:10/, /07:08/]);
    await expect(rows(page).first().getByRole('img', { name: '排便' })).toHaveText('💩');
  });

  test('5 種紀錄各有自己的圖示,點一列進原本詳情頁,返回時篩選不變', async ({
    signedInPage: page,
    session,
  }) => {
    const seeded = await seedEach(session, 200);
    await page.goto('/history');
    await expect(rows(page)).toHaveCount(5);
    const cases = [
      ['排便', '💩', `/bowel/${seeded.bowel.id}`, '偏硬'],
      ['嘔吐', '🤮', `/vomit/${seeded.vomit.id}`, '黃色膽汁'],
      ['點滴', '💉', `/fluid-injection/${seeded.fluid.id}`, '90 ml'],
      ['體重', '⚖️', `/weight/${seeded.weight.id}`, '5.12kg'],
      ['驗血', '🩸', `/bloodwork/${seeded.bloodwork.id}`, '已確認'],
    ];
    for (const [label, icon, path, detail] of cases) {
      await page.getByRole('button', { name: label, exact: true }).click();
      await expect(rows(page)).toHaveCount(1);
      await expect(rows(page).getByRole('img', { name: label })).toHaveText(icon);
      const listUrl = page.url();
      await rows(page).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByText(detail, { exact: true })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(listUrl);
      await expect(rows(page)).toHaveCount(1);
    }
  });

  test('先載 30 天,再用 previousDate 跨過空白期間,每段只打一次 timeline', async ({
    signedInPage: page,
    session,
  }) => {
    const cat = await createCat(session, `區間-${tag()}`);
    await createBowel(session, cat.id, { recordedAt: at(0, '00:01'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(29, '00:00'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(30, '23:59'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(400, '12:00'), isAbnormal: false });
    const ranges: string[] = [];
    const others: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (request.method() !== 'GET' || !url.pathname.includes('/cat-care/cats/')) return;
      if (url.pathname.endsWith('/timeline')) {
        ranges.push(`${url.searchParams.get('from')}..${url.searchParams.get('to')}`);
      } else {
        others.push(url.pathname);
      }
    });

    await page.goto('/history');
    await expect(rows(page)).toHaveCount(4);
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
    expect(ranges).toEqual([
      `${taipeiDate(29)}..${taipeiDate(0)}`,
      `${taipeiDate(59)}..${taipeiDate(30)}`,
      `${taipeiDate(429)}..${taipeiDate(400)}`,
    ]);
    expect(others).toEqual([]);
  });

  test('篩選後連續好幾段都沒有該類型,仍一路載到為止', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `多段-${tag()}`);
    for (const days of [0, 60, 120, 180]) {
      await apiRequest(session, 'POST', `/cats/${cat.id}/vomit-records`, {
        recordedAt: at(days, '00:01'),
        vomitType: 'food',
      });
    }
    await createBowel(session, cat.id, {
      recordedAt: at(300, '12:00'),
      stoolType: 'hard',
      isAbnormal: false,
    });

    await page.goto('/history?type=bowel');
    await expect(rows(page)).toContainText(['偏硬']);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
  });

  test('載入更早的那段失敗看得到錯誤,按重試後恢復', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `續載失敗-${tag()}`);
    await createBowel(session, cat.id, { recordedAt: at(0, '00:01'), isAbnormal: false });
    await createBowel(session, cat.id, { recordedAt: at(100, '12:00'), isAbnormal: false });
    let failing = true;
    await page.route(timelinePattern, async (route) => {
      const to = new URL(route.request().url()).searchParams.get('to');
      if (failing && to !== taipeiDate(0)) {
        await route.fulfill({ status: 500, json: {} });
        return;
      }
      await route.continue();
    });

    await page.goto('/history');
    await expect(page.getByText('載入失敗')).toBeVisible({ timeout: 20_000 });
    await expect(rows(page)).toHaveCount(1);
    failing = false;
    await page.getByRole('button', { name: '重試' }).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(page.getByText('載入失敗')).toHaveCount(0);
  });

  test('新增 5 種紀錄後,歷史頁看得到新的內容', async ({ signedInPage: page, session }) => {
    await createCat(session, `新增-${tag()}`);
    await page.goto('/history');
    await expect(page.getByText('還沒有任何紀錄')).toBeVisible();
    await goHome(page);

    const check = async (count: number, label: string) => {
      await openHistoryFromMenu(page);
      await expect(rows(page)).toHaveCount(count);
      await expect(rows(page).getByRole('img', { name: label })).toHaveCount(1);
      await goHome(page);
    };

    await page.getByRole('link', { name: '記一筆排便' }).click();
    let response = created(page, 'bowel-movements');
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await check(1, '排便');

    await page.getByRole('link', { name: '記一筆嘔吐' }).click();
    await page.getByLabel('型態').selectOption('hairball');
    response = created(page, 'vomit-records');
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await check(2, '嘔吐');

    await page.getByRole('link', { name: '記一筆點滴' }).click();
    await page.getByRole('button', { name: '左側' }).click();
    await page.getByRole('spinbutton').fill('111');
    await page.locator('select[name="fluidType"]').selectOption('normalSaline');
    response = created(page, 'fluid-injections');
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await check(3, '點滴');

    await page.getByRole('link', { name: '記一筆體重' }).click();
    await page.getByRole('spinbutton').fill('4.56');
    response = created(page, 'weight-records');
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await check(4, '體重');

    await page.getByRole('link', { name: '手動填寫驗血報告' }).click();
    response = created(page, 'bloodwork-records');
    await page.getByRole('button', { name: '儲存' }).click();
    await response;
    await expect(page).toHaveURL(/\/bloodwork\/(?!new)[^/]+$/);
    await openHistoryFromMenu(page);
    await expect(rows(page)).toHaveCount(5);
    await expect(rows(page).getByRole('img', { name: '驗血' })).toHaveCount(1);
  });

  test('嘔吐、點滴、體重修改與刪除後,歷史頁跟著變', async ({ signedInPage: page, session }) => {
    await seedEach(session, 1);
    await page.goto('/history');
    await expect(rows(page)).toHaveCount(5);

    const cases = [
      {
        label: '嘔吐',
        type: 'vomit',
        edit: async () => page.getByLabel('型態').selectOption('hairball'),
        after: '毛球',
      },
      {
        label: '點滴',
        type: 'fluid',
        edit: async () => page.locator('#volumeMl').fill('222'),
        after: '222 ml',
      },
      {
        label: '體重',
        type: 'weight',
        edit: async () => page.locator('#weightKg').fill('6.78'),
        after: '6.78kg',
      },
    ];

    let remaining = 5;
    for (const { label, type, edit, after } of cases) {
      const row = rows(page).filter({ has: page.getByRole('img', { name: label }) });
      await row.click();
      await page.getByRole('link', { name: '編輯' }).click();
      await edit();
      const patched = page.waitForResponse((response) => response.request().method() === 'PATCH');
      await page.getByRole('button', { name: '儲存' }).click();
      await patched;
      await expect(page).not.toHaveURL(/\/edit$/);
      await openHistoryFromMenu(page);
      await expect(row).toContainText(after);

      await row.click();
      await confirmDelete(page);
      await expect(page).toHaveURL(new RegExp(`/history\\?type=${type}$`));
      await expect(page.getByText('沒有更早的紀錄')).toBeVisible();
      await expect(rows(page)).toHaveCount(0);
      await page.getByRole('button', { name: '全部' }).click();
      remaining -= 1;
      await expect(rows(page)).toHaveCount(remaining);
    }
  });

  test('首頁摘要與兩個舊入口連到歷史頁,找不到紀錄的返回連結也是', async ({
    signedInPage: page,
    session,
  }) => {
    await seedEach(session, 0);
    for (const [text, type] of [
      ['偏硬', 'bowel'],
      ['5.12kg', 'weight'],
      ['90 ml', 'fluid'],
    ]) {
      await page.goto('/');
      await page.getByText(text).click();
      await expect(page).toHaveURL(new RegExp(`/history\\?type=${type}$`));
    }
    for (const [from, type] of [
      ['/bowel/calendar', 'bowel'],
      ['/weight/chart', 'weight'],
    ]) {
      await page.goto(from);
      await page.getByRole('link', { name: '查看歷史紀錄' }).click();
      await expect(page).toHaveURL(new RegExp(`/history\\?type=${type}$`));
    }
    const missing = randomUUID();
    for (const [from, name, type] of [
      [`/bowel/${missing}`, '回排便歷史', 'bowel'],
      [`/weight/${missing}`, '回體重歷史', 'weight'],
      [`/fluid-injection/${missing}`, '回點滴歷史', 'fluid'],
    ]) {
      await page.goto(from);
      await page.getByRole('link', { name }).click();
      await expect(page).toHaveURL(new RegExp(`/history\\?type=${type}$`));
    }
    await page.getByRole('button', { name: '開啟選單' }).click();
    await expect(page.getByRole('link', { name: '排便歷史' })).toBeVisible();
    await expect(page.getByRole('link', { name: '體重歷史' })).toBeVisible();
  });

  test('390px 寬、長文字與 6 個篩選都不橫向捲動', async ({ signedInPage: page, session }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    const { cat } = await seedEach(session, 0);
    await apiRequest(session, 'POST', `/cats/${cat.id}/vomit-records`, {
      recordedAt: at(0, '00:06'),
      vomitType: 'other',
      vomitTypeOther: 'x'.repeat(100),
    });

    await page.goto('/history');
    await expect(rows(page)).toHaveCount(6);
    for (const label of ['全部', '排便', '嘔吐', '點滴', '體重', '驗血']) {
      const chip = page.getByRole('button', { name: label, exact: true });
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await expect(chip).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
  });
});
