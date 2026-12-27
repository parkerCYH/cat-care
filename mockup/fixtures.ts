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
