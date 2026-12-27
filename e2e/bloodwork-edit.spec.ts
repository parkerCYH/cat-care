import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect, signInContextWith } from './support/fixtures';
import { apiRequest, createCat } from './support/api';
import { collectApiRequests } from './support/api-requests';

function valueInput(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=../..').locator('input');
}

test.describe('登入後:修改確認過的驗血紀錄', () => {
  test('改日期與數值,重新整理後是新內容且仍是已確認', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `驗血修改-${randomUUID().slice(0, 8)}`);
    const { id } = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
      recordedAt: new Date('2026-03-04T05:06').toISOString(),
      glu: 111,
      crea: 2,
    });

    await page.goto(`/bloodwork/${id}`);
    await page.getByRole('link', { name: '編輯' }).click();
    await expect(valueInput(page, '血糖 (GLU)')).toHaveValue('111');
    await page.getByLabel('檢驗日期').fill('2026-02-03T04:05');
    await valueInput(page, '血糖 (GLU)').fill('222');
    await valueInput(page, '肌酸酐 (CREA)').fill('');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto(`/bloodwork/${id}`);
    await page.reload();
    await expect(page.getByText('2026/02/03 04:05')).toBeVisible();
    await expect(page.getByText('222 mg/dL')).toBeVisible();
    await expect(page.getByText('2 mg/dL', { exact: true })).toHaveCount(0);
    await expect(page.getByText('已確認')).toBeVisible();
  });

  test('別人記的驗血紀錄看不到編輯,開編輯頁會回詳情頁', async ({ signedInPage: page, session, createPlayer }) => {
    const cat = await createCat(session, `驗血權限-${randomUUID().slice(0, 8)}`);
    const { id } = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
      recordedAt: new Date().toISOString(),
      glu: 111,
    });
    const other = await createPlayer();
    await apiRequest(session, 'POST', `/cats/${cat.id}/players`, { email: other.email });
    await signInContextWith(page.context(), other);

    await page.goto(`/bloodwork/${id}`);
    await expect(page.getByText('111 mg/dL')).toBeVisible();
    await expect(page.getByRole('link', { name: '編輯' })).toHaveCount(0);

    await page.goto(`/bloodwork/${id}/edit`);
    await expect(page).toHaveURL(new RegExp(`/bloodwork/${id}$`));
  });

  test('儲存失敗顯示訊息,留在原頁,填的內容還在', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, `驗血失敗-${randomUUID().slice(0, 8)}`);
    const { id } = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/bloodwork-records`, {
      recordedAt: new Date().toISOString(),
      glu: 111,
    });
    await page.route(`**/bloodwork-records/${id}`, (route) => route.fulfill({ status: 500, json: {} }));

    await page.goto(`/bloodwork/${id}/edit`);
    await valueInput(page, '血糖 (GLU)').fill('333');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByText('儲存失敗')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/bloodwork/${id}/edit$`));
    await expect(valueInput(page, '血糖 (GLU)')).toHaveValue('333');
  });
});

test('訪客修改驗血紀錄,重新整理後還在,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/history?type=bloodwork');
  await page.locator('main a[href^="/demo/bloodwork/demo-"]').first().click();
  await page.getByRole('link', { name: '編輯' }).click();
  await valueInput(page, '血糖 (GLU)').fill('444');
  const detailPath = new URL(page.url()).pathname.replace(/\/edit$/, '');
  await page.getByRole('button', { name: '儲存' }).click();
  await expect(page).toHaveURL(/\/demo\/?$/);

  await page.goto(detailPath);
  await page.reload();
  await expect(page.getByText('444 mg/dL')).toBeVisible();
  await expect(page.getByText('已確認')).toBeVisible();
  expect(apiRequests).toEqual([]);
});
