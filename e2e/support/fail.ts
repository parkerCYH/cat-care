import type { Page } from '@playwright/test';

export function fail(page: Page, pattern: string, methods: string | string[], status = 500) {
  return page.route(pattern, (route) =>
    [methods].flat().includes(route.request().method()) ? route.fulfill({ status, json: {} }) : route.fallback(),
  );
}
