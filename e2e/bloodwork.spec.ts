import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat } from './support/api';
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

async function uploadFakePhoto(page: Page) {
  await page.goto('/bloodwork/photo');
  await page.locator('input[type=file]').setInputFiles(fakeImage);
  await expect(page).toHaveURL(/\/bloodwork\/[0-9a-f-]{36}$/, { timeout: 30_000 });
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

  test('照片辨識一直沒有草稿,逾時後顯示辨識失敗', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `血檢逾時-${tag}`);

    await page.route('**/bloodwork-records/recognize', (route) =>
      route.fulfill({ status: 202, contentType: 'application/json', body: '{}' }),
    );
    await page.route('**/bloodwork-records', (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
        : route.continue(),
    );
    await page.clock.install();
    await page.goto('/bloodwork/photo');
    await page.locator('input[type=file]').setInputFiles(fakeImage);
    await expect(page.getByText('AI 辨識中,請稍候…')).toBeVisible();

    await page.clock.runFor(100_000);
    await expect(page.getByText('辨識失敗,請改用手動填寫')).toBeVisible();
    await expect(page.getByText('AI 辨識中,請稍候…')).toHaveCount(0);
  });
});
