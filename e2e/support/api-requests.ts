import type { Page } from '@playwright/test';

export function collectApiRequests(page: Page): string[] {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  });
  return apiRequests;
}
