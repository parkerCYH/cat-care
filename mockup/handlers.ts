import { delay, http, HttpResponse } from 'msw';
import { bowelItems, cats, normalItems, session, timelineOf } from './fixtures';
import { showMissing } from './overlay';
import { scenario } from './settings';

const BASE = '/api/v1/cat-care';

async function respond(build: () => Response) {
  if (scenario === 'loading') await delay('infinite');
  if (scenario === 'error') return HttpResponse.json({ message: 'mockup' }, { status: 500 });
  return build();
}

const timelineItems = {
  normal: [...bowelItems, ...normalItems],
  clean: [...bowelItems.filter((item) => !item.isAbnormal), ...normalItems],
  empty: [],
  error: [],
  loading: [],
};

export const handlers = [
  http.get(`${BASE}/auth/get-session`, () => HttpResponse.json(session)),
  http.get(`${BASE}/cats`, () => HttpResponse.json(cats)),
  http.get(`${BASE}/cats/:catId/timeline`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    return respond(() =>
      HttpResponse.json(
        timelineOf(timelineItems[scenario], params.get('from') ?? '', params.get('to') ?? ''),
      ),
    );
  }),
  http.all('/api/*', ({ request }) => {
    const { pathname } = new URL(request.url);
    showMissing(`${request.method} ${pathname}`);
    return HttpResponse.json({ message: `沒有假資料: ${pathname}` }, { status: 501 });
  }),
];
