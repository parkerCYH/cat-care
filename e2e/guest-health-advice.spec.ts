import { collectApiRequests } from './support/api-requests';
import { test, expect } from './support/fixtures';

const NOTICE = '示範結果，不是 AI 即時產生';
const FINDING = '腎臟指數（BUN、CREA）接近參考範圍上緣';

test('訪客對示範驗血紀錄取得建議,詳情的過去建議重新整理後還在,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/history?type=bloodwork');
  await page.locator('main a[href^="/demo/bloodwork/demo-"]').first().click();
  await expect(page.getByText('還沒有產生過建議')).toBeVisible();

  await page.getByRole('button', { name: '取得建議' }).click();
  await expect(page.getByText(FINDING)).toBeVisible();
  await expect(page.getByText(NOTICE)).toBeVisible();
  await page.getByRole('button', { name: '關閉', exact: true }).click();
  await expect(page.getByText(FINDING).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText(FINDING).first()).toBeVisible();
  await expect(page.getByText(NOTICE)).toBeVisible();
  expect(apiRequests).toEqual([]);
});
