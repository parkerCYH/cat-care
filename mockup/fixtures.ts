import { AxiosHeaders } from 'axios';
import type { SessionUser } from '@/lib/session';
import { createGuestAdapter } from '@/guest/adapter';
import { createGuestStore } from '@/guest/store';
import { getLanguage } from '@/i18n/language';

export const session: { user: SessionUser } = {
  user: { id: 'mockup-user', name: 'Mockup 使用者', email: 'mockup@example.com', image: null },
};

function demoApi() {
  const store = createGuestStore(() => ({
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  }));
  return { store, adapter: createGuestAdapter(store, getLanguage) };
}

const demo = demoApi();
const DAY_MS = 24 * 60 * 60 * 1000;
demo.store.setState(({ records }) => ({
  records: [
    ...records,
    ...records
      .filter((record) => record.type === 'bloodwork')
      .slice(0, 1)
      .flatMap((record) =>
        [0, 40, 75, 120, 160, 200].map((daysBefore) => ({
          ...record,
          id: `mockup-bloodwork-${daysBefore}`,
          status: daysBefore === 0 ? ('draft' as const) : record.status,
          recordedAt: new Date(Date.now() - daysBefore * DAY_MS).toISOString(),
        })),
      ),
  ],
}));

const withoutRecords = demoApi();
withoutRecords.store.setState({ records: [] });

export async function readDemo(requestUrl: string, { empty = false } = {}) {
  const { pathname, searchParams } = new URL(requestUrl);
  const { adapter } = empty ? withoutRecords : demo;
  const { data } = await adapter({
    method: 'get',
    url: pathname,
    params: Object.fromEntries(searchParams),
    headers: new AxiosHeaders(),
  });
  return data;
}
