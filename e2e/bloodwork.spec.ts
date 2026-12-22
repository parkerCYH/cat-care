import { randomUUID } from 'node:crypto';
import { test, expect, type HousePlayerSession } from './support/fixtures';
import { apiRequest, createCat } from './support/api';
import { API_URL } from './support/local-api';
import type { Page } from '@playwright/test';

const fakeImage = {
  name: 'e2e-fake-report.png',
  mimeType: 'image/png',
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  ),
};

function valueInput(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=../..').locator('input');
}

const failedMessage = '辨識失敗,請改用手動填寫';

async function startUpload(page: Page) {
  await page.goto('/bloodwork/photo');
  await page.locator('input[type=file]').setInputFiles(fakeImage);
}

async function recognizePhoto(session: HousePlayerSession, catId: string) {
  const form = new FormData();
  form.append('photo', new Blob([fakeImage.buffer], { type: fakeImage.mimeType }), fakeImage.name);
  const response = await fetch(`${API_URL}/api/v1/cat-care/cats/${catId}/bloodwork-records/recognize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.sessionToken}` },
    body: form,
  });
  expect(response.status).toBe(202);
}

function listBloodworkRecords(session: HousePlayerSession, catId: string) {
  return apiRequest<unknown[]>(session, 'GET', `/cats/${catId}/bloodwork-records`);
}

async function uploadFakePhoto(page: Page) {
  await startUpload(page);
  await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/, { timeout: 30_000 });
}

function setVisibility(page: Page, state: DocumentVisibilityState) {
  return page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    window.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

function answerFirstPollAsProcessing(page: Page) {
  return page.route(
    '**/bloodwork-jobs/*',
    (route) => route.fulfill({ json: { status: 'processing', bloodworkRecordId: null } }),
    { times: 1 },
  );
}

test.describe('登入後:血檢', () => {
  test('血檢手動新增存檔後出現在驗血紀錄', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢新增-${tag}`);

    await page.goto('/bloodwork/new');
    await valueInput(page, '血糖 (GLU)').fill('133');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/);
    await expect(page.getByText('已確認')).toBeVisible();
    await expect(page.getByText('133 mg/dL')).toBeVisible();
  });

  test('照片辨識產生草稿,改值後確認送出變成已確認', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢草稿-${tag}`);

    await uploadFakePhoto(page);
    await expect(page.getByText('草稿・待確認')).toBeVisible();
    await expect(page.getByText('105 mg/dL')).toBeVisible();
    await expect(page.getByText('1.4 mg/dL')).toBeVisible();
    await expect(page.getByText('30 mg/dL')).toBeVisible();

    await page.getByRole('button', { name: '編輯' }).click();
    await expect(valueInput(page, '血糖 (GLU)')).toHaveValue('105');
    await expect(valueInput(page, '肌酸酐 (CREA)')).toHaveValue('1.4');
    await expect(valueInput(page, '血中尿素氮 (BUN)')).toHaveValue('30');
    await valueInput(page, '血糖 (GLU)').fill('111');
    await page.getByRole('button', { name: '確認送出' }).click();

    await expect(page.getByText('已確認')).toBeVisible();
    await expect(page.getByText('草稿・待確認')).toHaveCount(0);
    await expect(page.getByText('111 mg/dL')).toBeVisible();
    await expect(page.getByRole('button', { name: '確認送出' })).toHaveCount(0);
  });

  test('血檢健康建議從載入中變成替身的固定建議', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢建議-${tag}`);

    await uploadFakePhoto(page);
    await page.route('**/bloodwork-records/health-advice', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await page.getByRole('button', { name: '取得建議' }).first().click();

    await expect(page.getByText('AI 正在分析驗血數據,請稍候…')).toBeVisible();
    await expect(page.getByText('[eve double] fixed abnormal finding')).toBeVisible();
    await expect(page.getByText('[eve double] fixed possible cause')).toBeVisible();
    await expect(page.getByText('[eve double] fixed recommended action')).toBeVisible();
    await expect(page.getByText('AI 正在分析驗血數據,請稍候…')).toHaveCount(0);
  });

  test('照片辨識成功後開啟這次作業的草稿,不會開到別人剛建立的草稿', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `血檢指定草稿-${tag}`);
    let ownRecordId: string | null = null;

    await page.route('**/bloodwork-jobs/*', async (route) => {
      const response = await route.fetch();
      const job = (await response.json()) as { status: string; bloodworkRecordId: string | null };
      if (job.status === 'success' && !ownRecordId) {
        ownRecordId = job.bloodworkRecordId;
        await recognizePhoto(session, cat.id);
        await expect.poll(async () => (await listBloodworkRecords(session, cat.id)).length).toBe(2);
      }
      await route.fulfill({ response });
    });

    await uploadFakePhoto(page);
    expect(ownRecordId).not.toBeNull();
    await expect(page).toHaveURL(new RegExp(`/bloodwork/${ownRecordId}$`));
  });

  test('辨識作業回失敗時馬上顯示失敗訊息,可前往手動填寫', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢失敗-${tag}`);

    await page.route('**/bloodwork-jobs/*', (route) =>
      route.fulfill({ json: { status: 'failed', bloodworkRecordId: null } }),
    );
    await startUpload(page);

    await expect(page.getByText(failedMessage)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: '前往手動填寫' }).click();
    await expect(page).toHaveURL(/\/bloodwork\/new$/);
  });

  test('辨識中顯示提示文字,90 秒後仍在辨識中就顯示失敗訊息', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢逾時-${tag}`);

    await page.route('**/bloodwork-jobs/*', (route) =>
      route.fulfill({ json: { status: 'processing', bloodworkRecordId: null } }),
    );
    await page.clock.install();
    const firstPoll = page.waitForResponse('**/bloodwork-jobs/*');
    await startUpload(page);
    await firstPoll;
    await expect(
      page.getByText('可以先離開這頁,稍後到驗血紀錄查看。如果沒有出現草稿,就是辨識失敗,請重新上傳或手動填寫'),
    ).toBeVisible();

    await page.clock.runFor(80_000);
    await expect(page.getByText('AI 辨識中,請稍候…')).toBeVisible();

    await page.clock.runFor(20_000);
    await expect(page.getByText(failedMessage)).toBeVisible();
    await expect(page.getByText('AI 辨識中,請稍候…')).toHaveCount(0);
  });

  test('切到背景超過 90 秒,回到前景查到已成功就開啟草稿', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `血檢背景-${tag}`);
    await page.clock.install();
    await page.goto('/bloodwork/photo');
    await expect(page.getByText('選擇或拍攝驗血報告照片')).toBeVisible();
    await setVisibility(page, 'hidden');
    await answerFirstPollAsProcessing(page);
    const firstPoll = page.waitForResponse('**/bloodwork-jobs/*');
    await page.locator('input[type=file]').setInputFiles(fakeImage);
    await firstPoll;
    await expect.poll(async () => (await listBloodworkRecords(session, cat.id)).length).toBe(1);

    await page.clock.runFor(95_000);
    await expect(page).toHaveURL(/\/bloodwork\/photo$/);
    await expect(page.getByText(failedMessage)).toHaveCount(0);

    await setVisibility(page, 'visible');
    await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  });

  test('超過 90 秒回到前景,第一次狀態查詢失敗、重試成功仍開啟草稿', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `血檢回前景斷線-${tag}`);
    await page.clock.install();
    await page.goto('/bloodwork/photo');
    await expect(page.getByText('選擇或拍攝驗血報告照片')).toBeVisible();
    await setVisibility(page, 'hidden');
    await answerFirstPollAsProcessing(page);
    const firstPoll = page.waitForResponse('**/bloodwork-jobs/*');
    await page.locator('input[type=file]').setInputFiles(fakeImage);
    await firstPoll;
    await expect.poll(async () => (await listBloodworkRecords(session, cat.id)).length).toBe(1);
    await page.clock.runFor(95_000);

    let aborted = false;
    await page.route('**/bloodwork-jobs/*', async (route) => {
      if (aborted || route.request().method() !== 'GET') {
        await route.continue();
        return;
      }
      aborted = true;
      await route.abort('internetdisconnected');
    });

    await setVisibility(page, 'visible');
    await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/, { timeout: 30_000 });
    expect(aborted).toBe(true);
  });

  test('照片上傳請求失敗時顯示辨識失敗', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢上傳失敗-${tag}`);

    await page.route('**/bloodwork-records/recognize', (route) =>
      route.fulfill({ status: 502, json: { error: 'eve unavailable' } }),
    );
    await startUpload(page);

    await expect(page.getByText(failedMessage)).toBeVisible();
  });

  test('查作業時草稿已被刪掉,導到驗血歷史', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `血檢草稿已刪-${tag}`);
    let deleted = false;

    await page.route('**/bloodwork-jobs/*', async (route) => {
      const response = await route.fetch();
      const job = (await response.json()) as { status: string; bloodworkRecordId: string | null };
      if (job.status !== 'success' || deleted) {
        await route.fulfill({ response });
        return;
      }
      await apiRequest(session, 'DELETE', `/cats/${cat.id}/bloodwork-records/${job.bloodworkRecordId}`);
      deleted = true;
      const afterDelete = await route.fetch();
      expect(await afterDelete.json()).toEqual({ status: 'success', bloodworkRecordId: null });
      await route.fulfill({ response: afterDelete });
    });

    await startUpload(page);
    await expect(page).toHaveURL(/\/bloodwork\/table$/, { timeout: 30_000 });
    expect(deleted).toBe(true);
  });

  test('狀態查詢一直沒有回應,90 秒後仍顯示失敗訊息', async ({ signedInPage: page, session }) => {
    test.setTimeout(60_000);
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢查詢卡住-${tag}`);

    await page.route('**/bloodwork-jobs/*', () => {});
    await page.clock.install();
    const firstPoll = page.waitForRequest('**/bloodwork-jobs/*');
    await startUpload(page);
    await firstPoll;

    await page.clock.runFor(120_000);
    await expect(page.getByText(failedMessage)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('AI 辨識中,請稍候…')).toHaveCount(0);
  });
});
