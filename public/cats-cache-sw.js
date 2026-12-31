self.catsCacheGeneration = 0;

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'cat-care-cats-cleared') return;
  self.catsCacheGeneration += 1;
  event.ports[0]?.postMessage('done');
});
