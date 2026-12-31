import type { Page } from '@playwright/test';

export async function openSettings(page: Page, menu: string, settings: string) {
  await page.getByRole('button', { name: menu }).click();
  await page.getByRole('button', { name: settings }).click();
}
