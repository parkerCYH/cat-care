import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, signInContextWith } from './support/fixtures';
import { apiRequest, createCat } from './support/api';
import { collectApiRequests } from './support/api-requests';

function valueInput(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=../..').locator('input');
}

async function createDraft(page: Page) {
  await page.goto('/bloodwork/photo');
  await page.locator('input[type=file]').setInputFiles({
    name: 'e2e-fake-report.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    ),
  });
  await expect(page.getByText('草稿・待確認')).toBeVisible();
  return new URL(page.url()).pathname.split('/').pop()!;
}

async function confirmDelete(page: Page) {
  await page.getByRole('button', { name: '刪除' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '刪除' }).click();
}

test.describe('登入後:刪除驗血紀錄', () => {
  for (const status of ['draft', 'confirmed'] as const) {
    test(`${status} 紀錄按取消不刪,確認後回歷史頁且不再出現`, async ({ signedInPage: page, session }) => {
      const cat = await createCat(session, `驗血刪除-${randomUUID().slice(0, 8)}`);
      const id =
        status === 'draft'
          ? await createDraft(page)
          : (
              await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
                recordedAt: new Date().toISOString(),
                glu: 105,
              })
            ).id;
      const link = page.locator(`main a[href="/bloodwork/${id}"]`);

      await page.goto('/history?type=bloodwork');
      await link.click();
      await page.getByRole('button', { name: '刪除' }).click();
      await page.getByRole('dialog').getByRole('button', { name: '取消' }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`/bloodwork/${id}$`));
      await page.reload();
      await expect(page.getByText('105 mg/dL')).toBeVisible();

      await confirmDelete(page);
      await expect(page).toHaveURL(/\/history\?type=bloodwork$/);
      await expect(page.getByText('還沒有任何紀錄')).toBeVisible();
      await expect(link).toHaveCount(0);
    });
  }

  test('取得過健康建議的紀錄刪得掉,其他紀錄的過去建議還在', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `驗血建議-${randomUUID().slice(0, 8)}`);
    const create = (glu: number) =>
      apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
        recordedAt: new Date().toISOString(),
        glu,
      });
    const removed = await create(111);
    const kept = await create(122);
    await apiRequest(session, 'POST', `/cats/${cat.id}/bloodwork-records/health-advice`, {
      bloodworkRecordIds: [removed.id, kept.id],
    });
    const adviceHistory = () =>
      apiRequest<{ id: string }[]>(session, 'GET', `/cats/${cat.id}/bloodwork-records/${kept.id}/health-advice`);
    const before = await adviceHistory();
    expect(before).toHaveLength(1);

    await page.goto(`/bloodwork/${removed.id}`);
    await confirmDelete(page);
    await expect(page).toHaveURL(/\/history\?type=bloodwork$/);

    await page.goto(`/bloodwork/${kept.id}`);
    await expect(page.getByText(/產生$/)).toBeVisible();
    expect((await adviceHistory()).map((item) => item.id)).toEqual(before.map((item) => item.id));
  });

  test('別人記的驗血紀錄看不到刪除', async ({ signedInPage: page, session, createPlayer }) => {
    const cat = await createCat(session, `驗血刪除權限-${randomUUID().slice(0, 8)}`);
    const { id } = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
      recordedAt: new Date().toISOString(),
      glu: 111,
    });
    const other = await createPlayer();
    await apiRequest(session, 'POST', `/cats/${cat.id}/players`, { email: other.email });
    await signInContextWith(page.context(), other);

    await page.goto(`/bloodwork/${id}`);
    await expect(page.getByText('111 mg/dL')).toBeVisible();
    await expect(page.getByRole('button', { name: '刪除' })).toHaveCount(0);
  });

  test('刪除失敗顯示訊息,留在原頁,草稿填到一半的內容還在', async ({ signedInPage: page, session }) => {
    await createCat(session, `驗血刪除失敗-${randomUUID().slice(0, 8)}`);
    const id = await createDraft(page);
    await page.route(`**/bloodwork-records/${id}`, (route) => route.fulfill({ status: 500, json: {} }));

    await page.goto(`/bloodwork/${id}`);
    await page.getByRole('button', { name: '編輯' }).click();
    await valueInput(page, '血糖 (GLU)').fill('333');
    await confirmDelete(page);
    await expect(page.getByText('刪除失敗', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/bloodwork/${id}$`));
    await expect(valueInput(page, '血糖 (GLU)')).toHaveValue('333');
  });
});

test('訪客刪除驗血紀錄,重新整理後還是刪掉的結果,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/history?type=bloodwork');
  const links = page.locator('main a[href^="/demo/bloodwork/demo-"]');
  await expect(links.first()).toBeVisible();
  const href = await links.first().getAttribute('href');
  await links.first().click();
  await confirmDelete(page);
  await expect(page).toHaveURL(/\/demo\/history\?type=bloodwork$/);
  await page.reload();
  await expect(page.locator(`main a[href="${href}"]`)).toHaveCount(0);
  await page.goto(href!);
  await expect(page.getByText('找不到這筆驗血紀錄')).toBeVisible();
  expect(apiRequests).toEqual([]);
});
