import { test, expect } from './support/fixtures';
import { PREVIEW_URL } from './support/local-api';

test.describe('登入頁', () => {
  test('build 出來的版本也只有 Google 登入', async ({ page }) => {
    await page.goto(`${PREVIEW_URL}/login`);

    await expect(page.getByRole('button', { name: '使用 Google 登入' })).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.getByText('開發環境')).toHaveCount(0);
  });
});
