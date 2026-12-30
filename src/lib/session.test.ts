import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '@/api/queryClient';
import { AXIOS_INSTANCE } from '@/api/mutator';
import { loginErrorMessage } from '@/lib/loginError';
import { messages } from '@/i18n/messages';
import { refreshSession, signOut } from '@/lib/session';

const CATS_QUERY_KEY = ['/api/v1/cat-care/cats'];
const USER_A = { id: 'a', name: 'A', email: 'a@e2e.invalid', image: null };
const USER_B = { id: 'b', name: 'B', email: 'b@e2e.invalid', image: null };

const events: string[] = [];

function stubServer(respond: (url: string) => Response) {
  vi.stubGlobal('fetch', async (url: string) => {
    events.push(`fetch ${url}`);
    return respond(url);
  });
}

function signedInAsAWithCats() {
  queryClient.setQueryData(['session'], USER_A);
  queryClient.setQueryData(CATS_QUERY_KEY, [{ id: 'cat-of-a', name: '甲貓' }]);
}

beforeEach(() => {
  events.length = 0;
  vi.stubGlobal('localStorage', {
    setItem: (key: string) => events.push(`local storage set ${key}`),
    removeItem: (key: string) => events.push(`local storage remove ${key}`),
  });
  vi.stubGlobal('window', {
    location: { replace: (url: string) => events.push(`replace ${url}`) },
    caches: {
      delete: async (name: string) => {
        events.push(`delete cache ${name}`);
        return true;
      },
    },
  });
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string) => events.push(`session storage ${key}`),
  });
  signedInAsAWithCats();
});

afterEach(() => {
  queryClient.clear();
  vi.unstubAllGlobals();
});

describe('換人時清掉上一個人的資料 (#216)', () => {
  it('登出成功後清掉查詢快取與手機上的貓咪清單快取', async () => {
    stubServer(() => Response.json({ success: true }));

    await signOut();

    expect(queryClient.getQueryData(CATS_QUERY_KEY)).toBeUndefined();
    expect(events).toEqual([
      'fetch /api/v1/cat-care/auth/sign-out',
      'session storage cat-care:signed-out',
      'local storage remove cat-care:signed-in',
      'delete cache cat-care-cats',
      'replace /',
    ]);
  });

  it('登出請求失敗時不清資料,往上拋錯', async () => {
    stubServer(() => new Response(null, { status: 500 }));

    await expect(signOut()).rejects.toThrow();

    expect(queryClient.getQueryData(['session'])).toEqual(USER_A);
    expect(queryClient.getQueryData(CATS_QUERY_KEY)).toBeDefined();
    expect(events).toEqual(['fetch /api/v1/cat-care/auth/sign-out']);
  });

  it('另一個人登入回來時,先清掉快取再取登入者', async () => {
    stubServer(() => Response.json({ user: USER_B }));

    await expect(refreshSession()).resolves.toEqual(USER_B);

    expect(queryClient.getQueryData(CATS_QUERY_KEY)).toBeUndefined();
    expect(queryClient.getQueryData(['session'])).toEqual(USER_B);
    expect(events).toEqual([
      'delete cache cat-care-cats',
      'fetch /api/v1/cat-care/auth/get-session',
      'local storage set cat-care:signed-in',
    ]);
  });

  it('API 回 401(session 過期)時清掉登入者與快取', async () => {
    const unauthorized = AXIOS_INSTANCE.get('/api/v1/cat-care/cats', {
      adapter: (config) =>
        Promise.reject(Object.assign(new Error('unauthorized'), { config, response: { status: 401 } })),
    });

    await expect(unauthorized).rejects.toThrow('unauthorized');

    await vi.waitFor(() => expect(events).toContain('delete cache cat-care-cats'));
    expect(queryClient.getQueryData(['session'])).toBeNull();
    expect(queryClient.getQueryData(CATS_QUERY_KEY)).toBeUndefined();
  });
});

describe('登入失敗的訊息 (#216)', () => {
  it('取消與其他錯誤各有訊息', () => {
    expect(loginErrorMessage('access_denied', messages.zh.login)).toBe('你取消了 Google 登入');
    expect(loginErrorMessage('server_error', messages.zh.login)).toBe('登入失敗,請重新登入');
  });
});
