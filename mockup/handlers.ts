import { delay, http, HttpResponse } from 'msw';
import { readDemo, session } from './fixtures';
import { showMissing } from './overlay';
import { scenario } from './settings';

const BASE = '/api/v1/cat-care';

async function respond(build: () => Promise<Response>) {
  if (scenario === 'loading') await delay('infinite');
  if (scenario === 'error') return HttpResponse.json({ message: 'mockup' }, { status: 500 });
  return build();
}

export const handlers = [
  http.get(`${BASE}/auth/get-session`, () => HttpResponse.json(session)),
  http.get(`${BASE}/cats`, async ({ request }) => HttpResponse.json(await readDemo(request.url))),
  http.get(`${BASE}/cats/:catId/timeline`, ({ request }) =>
    respond(async () =>
      HttpResponse.json(await readDemo(request.url, { empty: scenario === 'empty' })),
    ),
  ),
  ...['bowel-movements', 'weight-records', 'vomit-records'].map((resource) =>
    http.get(`${BASE}/cats/:catId/${resource}`, ({ request }) =>
      respond(async () =>
        HttpResponse.json(await readDemo(request.url, { empty: scenario === 'empty' })),
      ),
    ),
  ),
  http.get(`${BASE}/cats/:catId/visit-records`, ({ request }) =>
    respond(async () =>
      HttpResponse.json(await readDemo(request.url, { empty: scenario === 'empty' })),
    ),
  ),
  http.all('/api/*', ({ request }) => {
    const { pathname } = new URL(request.url);
    showMissing(`${request.method} ${pathname}`);
    return HttpResponse.json({ message: `沒有假資料: ${pathname}` }, { status: 501 });
  }),
];
