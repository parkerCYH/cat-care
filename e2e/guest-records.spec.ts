import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { collectApiRequests } from './support/api-requests';
import { test, expect } from './support/fixtures';

async function newestRecordId(page: Page, type: string): Promise<string> {
  return page.evaluate((recordType) => {
    const stored = JSON.parse(localStorage.getItem('cat-care-guest') ?? '{}') as {
      state: { records: { id: string; type: string }[] };
    };
    return stored.state.records.filter((record) => record.type === recordType).at(-1)!.id;
  }, type);
}

const cases = [
  {
    title: '排便',
    type: 'bowel',
    path: 'bowel',
    add: async (page: Page) => {
      await page.getByRole('button', { name: '偏軟' }).click();
    },
    edit: async (page: Page) => {
      await page.getByLabel('形狀').selectOption({ label: '水便' });
    },
    after: '水便',
  },
  {
    title: '體重',
    type: 'weight',
    path: 'weight',
    add: async (page: Page) => {
      await page.getByLabel('體重 (kg)').fill('4.37');
    },
    edit: async (page: Page) => {
      await page.locator('#weightKg').fill('4.91');
    },
    after: '4.91',
  },
  {
    title: '嘔吐',
    type: 'vomit',
    path: 'vomit',
    add: async (page: Page) => {
      await page.getByLabel('型態').selectOption('food');
    },
    edit: async (page: Page) => {
      await page.getByLabel('型態').selectOption('hairball');
    },
    after: '毛球',
  },
  {
    title: '點滴',
    type: 'fluid',
    path: 'fluid-injection',
    add: async (page: Page) => {
      await page.getByRole('button', { name: '右側' }).click();
      await page.getByLabel('cc 數量').fill('91');
      await page.locator('main form select').selectOption({ index: 1 });
    },
    edit: async (page: Page) => {
      await page.getByLabel('cc 數量').fill('137');
    },
    after: '137',
  },
];

for (const item of cases) {
  test(`訪客能新增、修改、刪除${item.title}紀錄,重新整理後還在`, async ({ page }) => {
    const apiRequests = collectApiRequests(page);
    await page.goto(`/demo/${item.path}/new`);
    await item.add(page);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/demo\/?$/);
    const id = await newestRecordId(page, item.type);
    const row = page.locator(`main a[href="/demo/${item.path}/${id}"]`);
    if (item.type === 'weight') await expect(row).toBeVisible();

    await page.goto(`/demo/history?type=${item.type}`);
    await expect(row).toBeVisible();

    await page.goto(`/demo/${item.path}/${id}`);
    await page.getByRole('link', { name: '編輯' }).click();
    await item.edit(page);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).not.toHaveURL(/\/edit$/);
    await page.goto(`/demo/history?type=${item.type}`);
    await expect(row).toContainText(item.after);

    await page.goto(`/demo/${item.path}/${id}`);
    await page.getByRole('button', { name: '刪除' }).click();
    await page.getByRole('button', { name: '刪除' }).last().click();
    await expect(page).toHaveURL(/\/demo\/history/);
    await page.reload();
    await expect(page.locator(`main a[href^="/demo/${item.path}/"]`).first()).toBeVisible();
    await expect(row).toHaveCount(0);
    expect(apiRequests).toEqual([]);
  });
}

test('訪客手動新增驗血紀錄,重新整理後還在', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/bloodwork/new');
  await page.getByText('血糖 (GLU)', { exact: true }).locator('xpath=../..').locator('input').fill('133');
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).not.toHaveURL(/\/bloodwork\/new$/);
  const id = await newestRecordId(page, 'bloodwork');
  await page.goto(`/demo/bloodwork/${id}`);
  await expect(page.getByText('133 mg/dL')).toBeVisible();
  await page.reload();
  await expect(page.getByText('133 mg/dL')).toBeVisible();

  const row = page.locator(`main a[href="/demo/bloodwork/${id}"]`);
  await page.goto('/demo/history?type=bloodwork');
  await expect(row).toBeVisible();
  await page.reload();
  await expect(row).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test('訪客能新增、修改、刪除貓咪,重新整理後還在', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  const name = `訪客貓-${randomUUID().slice(0, 8)}`;
  await page.goto('/demo/cats/new');
  await page.getByLabel('名字').fill(name);
  await page.getByRole('button', { name: '新增', exact: true }).click();
  await expect(page).not.toHaveURL(/\/cats\/new$/);
  await page.goto('/demo/cats');
  await page.getByRole('link', { name }).click();

  await page.getByRole('link', { name: '編輯基本資料' }).click();
  await page.getByLabel('名字').fill(`${name}改`);
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).not.toHaveURL(/\/edit$/);
  await page.goto('/demo/cats');
  await expect(page.getByRole('link', { name: `${name}改` })).toBeVisible();

  await page.getByRole('link', { name: `${name}改` }).click();
  await page.getByRole('button', { name: '刪除這隻貓咪' }).click();
  await page.getByRole('button', { name: '確定刪除' }).click();
  await expect(page).toHaveURL(/\/demo\/cats$/);
  await page.reload();
  await expect(page.getByRole('link', { name: '麻糬' })).toBeVisible();
  await expect(page.getByText(`${name}改`)).toHaveCount(0);
  expect(apiRequests).toEqual([]);
});

for (const [label, stored] of [
  ['不是 JSON', 'not json'],
  ['舊版格式', JSON.stringify({ state: { pets: [] }, version: 0 })],
  ['形狀不對', JSON.stringify({ state: { cats: 'x', records: null }, version: 1 })],
]) {
  test(`localStorage 放${label}的資料,畫面照常打得開`, async ({ page }) => {
    const apiRequests = collectApiRequests(page);
    await page.addInitScript((value) => localStorage.setItem('cat-care-guest', value), stored);
    await page.goto('/demo/cats');
    await expect(page.getByRole('link', { name: '麻糬' })).toBeVisible();
    await page.goto('/demo/history');
    await expect(page.getByText('示範模式,紀錄只存在這個瀏覽器')).toBeVisible();
    await expect(page.locator('main a[href^="/demo/"]').first()).toBeVisible();
    expect(apiRequests).toEqual([]);
  });
}

test('切換中英文後,訪客版畫面與示範資料都換語言', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/cats');
  await expect(page.getByRole('link', { name: '麻糬' })).toBeVisible();
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('button', { name: '系統設定' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('link', { name: 'Mochi' })).toBeVisible();
  await expect(page.getByRole('link', { name: '麻糬' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: '回到登入' })).toHaveCount(0);

  await page.goto('/demo/bowel/demo-bowel-2');
  await expect(page.getByText('Looser than usual, keep watching')).toBeVisible();
  await expect(page.getByText('比平常稀，再觀察')).toHaveCount(0);
  await page.goto('/demo/cats/demo-cat');
  await expect(page.getByText('Demo data: likes drinking from the tap')).toBeVisible();
  await expect(page.getByText('示範資料:愛喝水龍頭的水')).toHaveCount(0);
  expect(apiRequests).toEqual([]);
});

test('訪客新增的紀錄登入後看不到,已登入的人沒有恢復按鈕,首頁不載入訪客版的檔', async ({
  signedInPage: page,
}) => {
  const note = `訪客備註-${randomUUID().slice(0, 8)}`;
  await page.goto('/demo/bowel/new');
  await page.getByRole('button', { name: '偏軟' }).click();
  await page.getByLabel('備註').fill(note);
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).toHaveURL(/\/demo\/?$/);
  const id = await newestRecordId(page, 'bowel');

  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(new URL(request.url()).pathname));
  await page.goto('/');
  await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(scripts.filter((path) => /\/guest[-./]/.test(path))).toEqual([]);

  await page.goto(`/bowel/${id}`);
  await expect(page.getByText('找不到')).toBeVisible();
  await expect(page.getByText(note)).toHaveCount(0);

  await page.goto('/');
  await page.getByRole('button', { name: '開啟選單' }).click();
  await page.getByRole('button', { name: '系統設定' }).click();
  await expect(page.getByRole('dialog', { name: '系統設定' })).toBeVisible();
  await expect(page.getByRole('button', { name: '恢復成原本的示範資料' })).toHaveCount(0);
});
