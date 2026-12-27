import type { Page } from '@playwright/test';
import { expect } from './fixtures';

export async function visibleChinese(page: Page, userData: string) {
  const text = await page.evaluate(() =>
    [
      document.body.innerText,
      ...Array.from(document.querySelectorAll('[aria-label], [placeholder]')).map(
        (node) => `${node.getAttribute('aria-label') ?? ''} ${node.getAttribute('placeholder') ?? ''}`,
      ),
    ].join('\n'),
  );
  return text.replaceAll(userData, '').match(/[\u4e00-\u9fff]+/g) ?? [];
}

export async function expectEnglish(page: Page, marker: string, userData = 'Mimi') {
  await expect(page.getByText(marker).first(), `${page.url()} ${marker}`).toBeVisible({ timeout: 20_000 });
  expect.soft(await visibleChinese(page, userData), marker).toEqual([]);
}
