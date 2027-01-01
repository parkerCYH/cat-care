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
const withoutRecords = demoApi();
withoutRecords.store.setState({ records: [] });

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();

const summaryRecords = demo.store.getState().records.map((record) => {
  if (record.id === 'demo-visit-1') {
    const at = daysAgo(50);
    return { ...record, at, medication: { zh: '降磷劑 每日 2 次', en: 'Phosphate binder twice a day' } };
  }
  return record.id === 'demo-bloodwork-1' ? { ...record, at: daysAgo(48) } : record;
});
const latestBloodwork = summaryRecords.find((record) => record.type === 'bloodwork')!;
const full = demoApi();
full.store.setState({
  records: [
    ...summaryRecords,
    {
      ...latestBloodwork,
      type: 'bloodwork',
      id: 'mockup-bloodwork-2',
      at: daysAgo(3),
      status: 'confirmed',
      values: { glu: 105, crea: 2.4, bun: 39, tp: 7.0, alb: 3.2, alt: 61, k: 3.8, wbc: 9.1, hct: 33, plt: 244 },
    },
  ],
});
const partial = demoApi();
partial.store.setState({
  records: demo.store
    .getState()
    .records.filter((record) => ['demo-bowel-1', 'demo-bowel-3', 'demo-weight-1', 'demo-bloodwork-1'].includes(record.id)),
});

export async function readDemo(requestUrl: string, { empty = false, partial: sparse = false } = {}) {
  const { pathname, searchParams } = new URL(requestUrl);
  const { adapter } = empty ? withoutRecords : sparse ? partial : full;
  const { data } = await adapter({
    method: 'get',
    url: pathname,
    params: Object.fromEntries(searchParams),
    headers: new AxiosHeaders(),
  });
  return data;
}
