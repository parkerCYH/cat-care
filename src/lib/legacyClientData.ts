const LEGACY_AUTH_KEY = 'cat-care-auth';
const LEGACY_CATS_CACHE_PREFIX = 'workbox-runtime-';

export async function clearLegacyClientData() {
  window.localStorage.removeItem(LEGACY_AUTH_KEY);
  if (!('caches' in window)) return;
  const names = await window.caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(LEGACY_CATS_CACHE_PREFIX))
      .map((name) => window.caches.delete(name)),
  );
}
