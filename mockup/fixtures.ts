import { AxiosHeaders } from 'axios';
import type { SessionUser } from '@/lib/session';
import { createGuestAdapter } from '@/guest/adapter';
import { createGuestStore } from '@/guest/store';
import { getLanguage } from '@/i18n/language';
import { addDays, toTaipeiDateParam } from '@/lib/date';
import type { VisitRecord, VisitTimelineItem } from '@/lib/visit';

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

export const caregivers = [
  { id: 'mockup-user', name: 'Mockup 使用者', email: 'mockup@example.com' },
  { id: 'mockup-helper', name: '示範照護者', email: 'helper@example.com' },
];

const daysFromNow = (days: number) => toTaipeiDateParam(addDays(new Date(), days).toISOString());

export function visitRecords(catId: string): VisitRecord[] {
  const base = { catId, createdAt: new Date().toISOString() };
  return [
    {
      ...base,
      id: 'mockup-visit-1',
      visitDate: daysFromNow(0),
      hospital: '示範動物醫院',
      reason: '定期回診',
      vetAdvice: '腎指數比上次高一點。\n改吃腎臟處方飼料,一天分四餐,多放一碗水。',
      medication: '磷結合劑,早晚各一次',
      nextVisitDate: daysFromNow(30),
      recordedBy: 'mockup-helper',
    },
    {
      ...base,
      id: 'mockup-visit-2',
      visitDate: daysFromNow(-40),
      hospital: null,
      reason: null,
      vetAdvice: null,
      medication: null,
      nextVisitDate: null,
      recordedBy: 'mockup-user',
    },
  ];
}

export function visitTimelineItems(catId: string): VisitTimelineItem[] {
  return visitRecords(catId).map(({ id, visitDate, hospital, reason }) => ({
    type: 'visit',
    id,
    occurredAt: new Date(`${visitDate}T12:00:00+08:00`).toISOString(),
    hospital,
    reason,
  }));
}
