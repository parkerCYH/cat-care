import { delay, http, HttpResponse } from 'msw';
import { feedings, readDemo, readTimeline, session } from './fixtures';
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
    respond(async () => HttpResponse.json(await readTimeline(request.url, { empty: scenario === 'empty' }))),
  ),
  http.get(`${BASE}/cats/:catId/feeding-records`, () =>
    respond(async () => HttpResponse.json(scenario === 'empty' ? [] : feedings)),
  ),
  http.get(`${BASE}/feeding-records/:id`, ({ params }) =>
    respond(async () => HttpResponse.json(feedings.find((record) => record.id === params.id))),
  ),
  ...['bowel-movements', 'weight-records', 'vomit-records', 'visit-records'].map((resource) =>
    http.get(`${BASE}/cats/:catId/${resource}`, ({ request }) =>
      respond(async () =>
        HttpResponse.json(await readDemo(request.url, { empty: scenario === 'empty' })),
      ),
    ),
  ),
  http.all('/api/*', ({ request }) => {
    const { pathname } = new URL(request.url);
    showMissing(`${request.method} ${pathname}`);
    return HttpResponse.json({ message: `沒有假資料: ${pathname}` }, { status: 501 });
  }),
];
