import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, signInContextWith, type HousePlayer } from './support/fixtures';
import { apiRequest, createCat, type CatRef } from './support/api';
import { openBuiltApp } from './support/built-app';

const CATS_PATH = '/api/v1/cat-care/cats';

async function openControlled(page: Page, session: HousePlayer, path: string) {
  await signInContextWith(page.context(), session);
  await openBuiltApp(page, path);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await expect.poll(() => storedCats(page)).not.toBeNull();
}

function storedCats(page: Page) {
  return page.evaluate(async (path) => {
    const cache = await caches.open('cat-care-cats');
    const response = await cache.match(path);
    return response ? await response.text() : null;
  }, CATS_PATH);
}

async function holdNextCatsUpdate(page: Page) {
  let release = () => {};
  let markHeld = () => {};
  let markDone = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const held = new Promise<void>((resolve) => (markHeld = resolve));
  const done = new Promise<void>((resolve) => (markDone = resolve));
  let taken = false;
  await page.context().route(`**${CATS_PATH}`, async (route) => {
    const request = route.request();
    if (taken || request.method() !== 'GET' || !request.serviceWorker()) return route.fallback();
    taken = true;
    const response = await route.fetch();
    markHeld();
    await gate;
    await route.fulfill({ response });
    markDone();
  });
  await page.reload();
  await held;
  return async () => {
    release();
    await done;
    await page.waitForTimeout(1000);
  };
}

async function visit(page: Page, path: string) {
  await page.evaluate((target) => {
    history.pushState({}, '', target);
    dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

interface Scenario {
  title: string;
  start: (cat: CatRef) => string;
  owner: 'me' | 'other';
  soleCaregiver?: boolean;
  act: (page: Page, cat: CatRef, other: HousePlayer, newName: string) => Promise<void>;
  check: (page: Page, cat: CatRef, other: HousePlayer, newName: string) => Promise<void>;
  stored: (stored: string, cat: CatRef, other: HousePlayer, newName: string) => void;
}

async function expectGone(page: Page, cat: CatRef) {
  await visit(page, '/cats');
  await expect(page.getByRole('main').getByText(cat.name)).toHaveCount(0);
  await openBuiltApp(page, `/cats/${cat.id}`);
  await expect(page).toHaveURL(/\/cats$/);
  await expect(page.getByRole('main').getByText(cat.name)).toHaveCount(0);
}

const scenarios: Scenario[] = [
  {
    title: '新增貓咪',
    owner: 'me',
    start: () => '/cats',
    act: async (page, _cat, _other, newName) => {
      await visit(page, '/cats/new');
      await page.locator('#name').fill(newName);
      await page.locator('#birthdate').fill('2020-01-01');
      await page.locator('button[type="submit"]').click();
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
    },
    check: async (page, _cat, _other, newName) => {
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
      await visit(page, '/cats');
      await page.getByRole('main').getByText(newName).click();
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
    },
    stored: (stored, _cat, _other, newName) => expect(stored).toContain(newName),
  },
  {
    title: '編輯名字',
    owner: 'me',
    start: (cat) => `/cats/${cat.id}`,
    act: async (page, cat, _other, newName) => {
      await visit(page, `/cats/${cat.id}/edit`);
      await page.locator('#name').fill(newName);
      await page.locator('button[type="submit"]').click();
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
    },
    check: async (page, _cat, _other, newName) => {
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
      await visit(page, '/cats');
      await page.getByRole('main').getByText(newName).click();
      await expect(page.getByRole('heading', { name: newName })).toBeVisible();
    },
    stored: (stored, _cat, _other, newName) => expect(stored).toContain(newName),
  },
  {
    title: '轉移晶片登記人',
    owner: 'me',
    start: (cat) => `/cats/${cat.id}`,
    act: async (page, cat, other) => {
      await visit(page, `/cats/${cat.id}/transfer-chip`);
      await page.locator('#email').selectOption(other.email);
      await page.locator('button[type="submit"]').click();
      await expect(page).toHaveURL(new RegExp(`/cats/${cat.id}$`));
    },
    check: async (page, _cat, other) => {
      await expect(
        page.getByRole('listitem').filter({ hasText: other.email }).locator('span.bg-amber-100'),
      ).toBeVisible();
    },
    stored: (stored, _cat, other) => expect(stored).toContain(`"chipPlayerId":"${other.playerId}"`),
  },
  {
    title: '刪除貓咪',
    owner: 'me',
    soleCaregiver: true,
    start: (cat) => `/cats/${cat.id}`,
    act: async (page) => {
      await page.locator('button.text-red-600.underline').click();
      await page.locator('dialog[open] button').last().click();
      await expect(page).toHaveURL(/\/cats$/);
    },
    check: expectGone,
    stored: (stored, cat) => expect(stored).not.toContain(cat.id),
  },
  {
    title: '退出照護',
    owner: 'other',
    start: (cat) => `/cats/${cat.id}`,
    act: async (page) => {
      await page.getByRole('listitem').getByRole('button').click();
      await page.locator('dialog[open] button').last().click();
      await expect(page).toHaveURL(/\/cats$/);
    },
    check: expectGone,
    stored: (stored, cat) => expect(stored).not.toContain(cat.id),
  },
];

async function setUp(scenario: Scenario, createPlayer: () => Promise<HousePlayer>) {
  const me = await createPlayer();
  const other = await createPlayer();
  const [owner, invited] = scenario.owner === 'me' ? [me, other] : [other, me];
  const cat = await createCat(owner, `快取-${randomUUID().slice(0, 8)}`);
  if (!scenario.soleCaregiver) {
    await apiRequest(owner, 'POST', `/cats/${cat.id}/players`, { email: invited.email });
  }
  return { me, other, cat, newName: `新名-${randomUUID().slice(0, 8)}` };
}

for (const late of [false, true]) {
  test.describe(late ? '背景更新晚回來' : '真的 service worker 上的操作結果', () => {
    for (const scenario of scenarios) {
      test(`${scenario.title}後畫面與手機裡的清單是新的`, async ({ page, createPlayer }) => {
        const { me, other, cat, newName } = await setUp(scenario, createPlayer);
        await openControlled(page, me, scenario.start(cat));
        const releaseLateUpdate = late ? await holdNextCatsUpdate(page) : null;

        await scenario.act(page, cat, other, newName);
        await expect.poll(() => storedCats(page)).not.toBeNull();
        await releaseLateUpdate?.();

        scenario.stored((await storedCats(page)) ?? '', cat, other, newName);
        await scenario.check(page, cat, other, newName);
        await page.reload();
        await scenario.check(page, cat, other, newName);
      });
    }
  });
}

test('再次打開 app 時,後端還沒回應就先顯示手機裡的清單', async ({ page, createPlayer }) => {
  const me = await createPlayer();
  const cat = await createCat(me, `快取-${randomUUID().slice(0, 8)}`);
  await openControlled(page, me, '/cats');

  const release = await holdNextCatsUpdate(page);

  await expect(page.getByRole('main').getByText(cat.name)).toBeVisible();
  await release();
});

test('手機裡的清單沒有剛新增的貓,直接開牠的網址看得到詳情頁', async ({ page, createPlayer }) => {
  const me = await createPlayer();
  await createCat(me, `快取-${randomUUID().slice(0, 8)}`);
  await openControlled(page, me, '/cats');
  const added = await createCat(me, `新增-${randomUUID().slice(0, 8)}`);
  expect(await storedCats(page)).not.toContain(added.id);

  await openBuiltApp(page, `/cats/${added.id}`);

  await expect(page.getByRole('heading', { name: added.name })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/cats/${added.id}$`));
});
