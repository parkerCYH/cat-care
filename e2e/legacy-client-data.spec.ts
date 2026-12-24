import { test, expect } from './support/fixtures';
import { PREVIEW_URL } from './support/local-api';

test('從舊版更新上來時,清掉舊的登入資料與貓咪清單快取', async ({ signedInPage: page }) => {
  const legacyCache = `workbox-runtime-${PREVIEW_URL}/`;
  await page.goto(`${PREVIEW_URL}/`);
  await page.evaluate(async (cacheName) => {
    window.localStorage.setItem(
      'cat-care-auth',
      JSON.stringify({ state: { sessionToken: 'legacy', playerId: 'legacy' }, version: 0 }),
    );
    const cache = await window.caches.open(cacheName);
    await cache.put('/api/v1/cat-care/cats?legacy', new Response('[{"name":"舊版的貓"}]'));
  }, legacyCache);

  await page.reload();

  await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
  await expect
    .poll(() => page.evaluate((cacheName) => window.caches.has(cacheName), legacyCache))
    .toBe(false);
  expect(await page.evaluate(() => window.localStorage.getItem('cat-care-auth'))).toBeNull();
});
