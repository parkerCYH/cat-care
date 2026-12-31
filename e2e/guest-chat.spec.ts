import { collectApiRequests } from './support/api-requests';
import { test, expect } from './support/fixtures';

const QUESTION = '怎麼讓貓咪多喝水？';
const ANSWER = /可以多放幾個水碗/;

test('訪客點準備好的問題看示範回覆,對話保留,不打任何 API', async ({ page }) => {
  const apiRequests = collectApiRequests(page);
  await page.goto('/demo/chat');
  await page.getByRole('button', { name: '新建對話' }).click();
  await expect(page).toHaveURL(/\/demo\/chat\/demo-cat\/.+/);

  await page.getByRole('button', { name: QUESTION }).click();
  await expect(page.getByText(ANSWER)).toBeVisible();
  const conversationUrl = page.url();

  await page.getByRole('button', { name: '關閉對話' }).click();
  const row = page.locator('main a[href^="/demo/chat/demo-cat/"]');
  await expect(row).toHaveCount(1);
  await page.reload();
  await row.click();
  await expect(page).toHaveURL(conversationUrl);
  await expect(page.getByText(ANSWER)).toBeVisible();

  expect(apiRequests).toEqual([]);
});
