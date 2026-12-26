import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Plugin } from 'vite';

const WORKER_FILE = 'mockServiceWorker.js';

export function serveMockup(): Plugin {
  const workerPath = createRequire(import.meta.url).resolve(`msw/${WORKER_FILE}`);
  return {
    name: 'serve-mockup',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(`/${WORKER_FILE}`, (_request, response) => {
        response.setHeader('Content-Type', 'text/javascript');
        response.end(readFileSync(workerPath));
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('/src/main.tsx', '/mockup/main.ts'),
    },
  };
}

export function forbidMockupInBuild(): Plugin {
  let publicDir = '';
  return {
    name: 'forbid-mockup-in-build',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const leaked = Object.values(bundle)
        .flatMap((output) => (output.type === 'chunk' ? output.moduleIds : []))
        .filter((id) => /\/node_modules\/msw\/|\/mockup\//.test(id));
      if (existsSync(path.join(publicDir, WORKER_FILE))) leaked.push(`public/${WORKER_FILE}`);
      if (leaked.length > 0) this.error(`正式 build 包到 mockup 的內容:\n${leaked.join('\n')}`);
    },
  };
}
