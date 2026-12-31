import { delay, http, HttpResponse } from 'msw';
import { toTaipeiDateParam } from '@/lib/date';
import { caregivers, readDemo, session, visitRecords, visitTimelineItems } from './fixtures';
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
  http.get(`${BASE}/cats/:catId/timeline`, ({ request, params }) =>
    respond(async () => {
      const empty = scenario === 'empty';
      const timeline = await readDemo(request.url, { empty });
      const query = new URL(request.url).searchParams;
      const from = query.get('from');
      const to = query.get('to');
      const visits = empty ? [] : visitTimelineItems(String(params.catId)).filter((item) => {
        const date = toTaipeiDateParam(item.occurredAt);
        return (!from || date >= from) && (!to || date <= to);
      });
      const items = [...timeline.items, ...visits].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
      return HttpResponse.json({ ...timeline, items });
    }),
  ),
  http.get(`${BASE}/cats/:catId/visit-records`, ({ params }) =>
    respond(async () => HttpResponse.json(scenario === 'empty' ? [] : visitRecords(String(params.catId)))),
  ),
  http.get(`${BASE}/cats/:catId/players`, () => HttpResponse.json(caregivers)),
  http.all('/api/*', ({ request }) => {
    const { pathname } = new URL(request.url);
    showMissing(`${request.method} ${pathname}`);
    return HttpResponse.json({ message: `沒有假資料: ${pathname}` }, { status: 501 });
  }),
];
