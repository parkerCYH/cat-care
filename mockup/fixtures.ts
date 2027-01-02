import { AxiosHeaders } from 'axios';
import type { SessionUser } from '@/lib/session';
import { createGuestAdapter } from '@/guest/adapter';
import { createGuestStore } from '@/guest/store';
import { getLanguage } from '@/i18n/language';
import type { FeedingRecord } from '@/lib/feeding';
import { toTaipeiDateParam } from '@/lib/date';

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

const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3600000).toISOString();

export const feedings: FeedingRecord[] = [
  { id: 'feeding-1', recordedAt: at(0.2), food: 'can', foodOther: null, grams: null, portions: 1, notes: '換了新口味' },
  { id: 'feeding-2', recordedAt: at(5), food: 'dry', foodOther: null, grams: 10, portions: null, notes: null },
  { id: 'feeding-3', recordedAt: at(24), food: 'other', foodOther: '水煮雞胸肉', grams: null, portions: 0.5, notes: null },
];

export async function readTimeline(requestUrl: string, options: { empty: boolean }) {
  const data = await readDemo(requestUrl, options);
  const { searchParams } = new URL(requestUrl);
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '9999';
  const added = options.empty
    ? []
    : feedings
        .filter((record) => {
          const day = toTaipeiDateParam(record.recordedAt);
          return day >= from && day <= to;
        })
        .map(({ id, recordedAt, food, foodOther, grams, portions }) => ({ id, occurredAt: recordedAt, type: 'feeding', food, foodOther, grams, portions }));
  const items = [...data.items, ...added].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return { ...data, items };
}
