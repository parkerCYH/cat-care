import type { Page } from '@playwright/test';

export async function openSettings(page: Page, menu: string, settings: string) {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('button', { name: settings }).click();
}

export async function switchToEnglish(page: Page) {
  await openSettings(page, '開啟選單', '系統設定');
  await page.getByRole('button', { name: 'English' }).click();
}
