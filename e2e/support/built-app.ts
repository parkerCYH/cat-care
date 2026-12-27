import type { Page } from '@playwright/test';
import { PREVIEW_URL } from './local-api';

export async function openBuiltApp(page: Page, path: string) {
  await page.goto(`${PREVIEW_URL}${path}`);
}
