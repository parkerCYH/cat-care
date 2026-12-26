import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { showBadge } from './overlay';
import { scenario, variant } from './settings';

showBadge(`Mockup · ${scenario} · ${variant}`);
await setupWorker(...handlers).start({ onUnhandledRequest: 'bypass', quiet: true });
await import('../src/main');
