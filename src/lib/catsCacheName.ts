export const CATS_CACHE_NAME = 'cat-care-cats';

export async function clearCatsCache() {
  if ('caches' in window) await window.caches.delete(CATS_CACHE_NAME);
}
