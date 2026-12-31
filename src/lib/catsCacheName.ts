export const CATS_CACHE_NAME = 'cat-care-cats';

const SERVICE_WORKER_REPLY_TIMEOUT_MS = 1000;

async function discardPendingCatsUpdates() {
  const worker = globalThis.navigator?.serviceWorker?.controller;
  if (!worker) return;
  await new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    const finish = () => {
      clearTimeout(timer);
      channel.port1.close();
      resolve();
    };
    const timer = setTimeout(finish, SERVICE_WORKER_REPLY_TIMEOUT_MS);
    channel.port1.onmessage = finish;
    worker.postMessage({ type: 'cat-care-cats-cleared' }, [channel.port2]);
  });
}

export async function clearCatsCache() {
  await discardPendingCatsUpdates();
  if ('caches' in window) await window.caches.delete(CATS_CACHE_NAME);
}
