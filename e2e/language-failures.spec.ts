import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { createBloodwork, createCat } from './support/api';
import { expectEnglish } from './support/chinese';

const fakeImage = {
  name: 'report.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  ),
};

function fail(page: Page, pattern: string, method: string, status = 500) {
  return page.route(pattern, (route) =>
    route.request().method() === method ? route.fulfill({ status, json: {} }) : route.fallback(),
  );
}

test.use({ locale: 'en-US' });

test('新增失敗:排便、嘔吐、點滴、驗血', async ({ signedInPage: page, session, housePlayer }) => {
  await createCat(session, 'Mimi');
  await fail(page, '**/api/v1/cat-care/cats/**', 'POST');
  const submit = page.locator('form button[type="submit"]');

  await page.goto('/bowel/new');
  await page.locator('form button[type="button"]').first().click();
  await submit.click();
  await expectEnglish(page, 'Could not save the record', housePlayer.name);

  await page.goto('/vomit/new');
  await page.locator('select').selectOption({ index: 1 });
  await submit.click();
  await expectEnglish(page, 'Could not', housePlayer.name);

  await page.goto('/fluid-injection/new');
  await page.locator('form button[type="button"]').first().click();
  await page.locator('input[type="number"]').fill('100');
  await page.locator('select').selectOption({ index: 1 });
  await submit.click();
  await expectEnglish(page, 'Could not', housePlayer.name);

  await page.goto('/bloodwork/new');
  await page.locator('input[type="number"]').first().fill('133');
  await submit.click();
  await expectEnglish(page, 'Could not', housePlayer.name);
});

for (const [name, pattern, path, marker] of [
  ['首頁貓清單', '**/api/v1/cat-care/cats', '/', 'Could not load your cats'],
  ['歷史日紀錄', '**/api/v1/cat-care/cats/*/**', '/history?view=calendar', 'Could not load'],
  ['歷史圖表', '**/api/v1/cat-care/cats/*/**', '/history?view=chart', 'Could not load'],
]) {
  test(`讀取失敗:${name}`, async ({ signedInPage: page, session, housePlayer }) => {
    await createCat(session, 'Mimi');
    await fail(page, pattern, 'GET');
    await page.goto(path);
    await expectEnglish(page, marker, housePlayer.name);
  });
}

test('照片辨識失敗與驗血確認失敗', async ({ signedInPage: page, session, housePlayer }) => {
  await createCat(session, 'Mimi');
  const upload = async () => {
    await page.goto('/bloodwork/photo');
    await page.locator('input[type=file]').setInputFiles(fakeImage);
  };
  await upload();
  await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await fail(page, '**/bloodwork-records/*', 'PATCH');
  await page.getByRole('button', { name: /confirm/i }).click();
  await expectEnglish(page, 'Could not confirm', housePlayer.name);

  await fail(page, '**/bloodwork-records/recognize', 'POST');
  await upload();
  await expectEnglish(page, 'Could not read the report', housePlayer.name);
});

test('健康建議失敗', async ({ signedInPage: page, session, housePlayer }) => {
  const cat = await createCat(session, 'Mimi');
  const record = await createBloodwork(session, cat.id);
  await fail(page, '**/bloodwork-records/*/health-advice', 'GET');
  await fail(page, '**/bloodwork-records/health-advice', 'POST');
  await page.goto(`/bloodwork/${record.id}`);
  await expectEnglish(page, 'Could not load past advice', housePlayer.name);
  await page.getByRole('button', { name: 'Get advice' }).click();
  await expectEnglish(page, 'Could not get advice', housePlayer.name);
});

test('邀請失敗與轉移晶片失敗', async ({ signedInPage: page, session, housePlayer }) => {
  const cat = await createCat(session, 'Mimi');
  const invite = async () => {
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByRole('button', { name: 'Send invite' }).click();
  };
  await page.goto(`/cats/${cat.id}/invite`);
  await invite();
  await expectEnglish(page, 'No account', housePlayer.name);
  await fail(page, '**/cats/*/players', 'POST');
  await invite();
  await expectEnglish(page, 'Could not send the invite', housePlayer.name);

  await fail(page, '**/cats/*/chip-player', 'PUT');
  await page.goto(`/cats/${cat.id}/transfer-chip`);
  await page.locator('select').selectOption(housePlayer.email);
  await page.locator('button[type="submit"]').click();
  await expectEnglish(page, 'Transfer failed', housePlayer.name);
});

test('聊天網路錯誤', async ({ signedInPage: page, session, housePlayer }) => {
  await createCat(session, 'Mimi');
  await page.goto('/chat');
  await page.getByRole('button', { name: 'New conversation' }).click();
  await page.route('**/conversations/*/messages', (route) =>
    route.request().method() === 'POST' ? route.abort() : route.fallback(),
  );
  await page.getByPlaceholder('Type a message…').fill('hello');
  await page.getByRole('button', { name: 'Send' }).click();
  await expectEnglish(page, 'Connection lost', housePlayer.name);
});
