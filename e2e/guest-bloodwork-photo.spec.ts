import { collectApiRequests } from './support/api-requests';
import { test, expect } from './support/fixtures';

test('訪客送出範例化驗單,確認存檔後歷史頁多一筆,重新整理還在,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  const bloodworkRows = page.locator('main a[href^="/demo/bloodwork/demo-"]');

  await page.goto('/demo/history?type=bloodwork');
  await expect(bloodworkRows).toHaveCount(1);

  await page.goto('/demo/bloodwork/photo');

  await page.getByRole('button', { name: '選這張範例化驗單並送出' }).click();
  await expect(page).toHaveURL(/\/demo\/bloodwork\/demo-photo-/);
  await expect(page.getByText('285', { exact: false }).first()).toBeVisible();
  await page.getByRole('button', { name: '確認送出' }).click();
  await expect(page.getByText('已確認')).toBeVisible();

  await page.goto('/demo/history?type=bloodwork');
  await expect(bloodworkRows).toHaveCount(2);
  await page.reload();
  await expect(bloodworkRows).toHaveCount(2);
  expect(apiRequests).toEqual([]);
});
