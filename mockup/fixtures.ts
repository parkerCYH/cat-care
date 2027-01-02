import { AxiosHeaders } from 'axios';
import type { SessionUser } from '@/lib/session';
import { createGuestAdapter } from '@/guest/adapter';
import { createGuestStore } from '@/guest/store';
import { getLanguage } from '@/i18n/language';
import type { GuestRecord } from '@/guest/data';
import { scenario } from './settings';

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

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const bowelAt = (days: number): GuestRecord => ({
  id: `mockup-bowel-${days}`,
  catId: 'demo-cat',
  at: daysAgo(days),
  type: 'bowel',
  stoolType: 'normal',
  isAbnormal: false,
  notes: null,
});
const weightAt = (days: number, weightGrams: number): GuestRecord => ({
  id: `mockup-weight-${days}`,
  catId: 'demo-cat',
  at: daysAgo(days),
  type: 'weight',
  weightGrams,
  method: 'catScale',
  notes: null,
});

demo.store.setState(({ records }) => ({
  records:
    scenario === 'partial'
      ? [bowelAt(2), bowelAt(5), bowelAt(9), weightAt(3, 4200)]
      : [
          ...records.filter((record) => record.type !== 'bowel'),
          ...[2, 5, 8, 10, 13, 16, 19, 22, 25, 28].map(bowelAt),
          ...Array.from({ length: 30 }, (_, index) => bowelAt(181 + index)),
          weightAt(92, 4450),
        ],
}));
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
