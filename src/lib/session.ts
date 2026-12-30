import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';
import { CATS_CACHE_NAME } from '@/lib/catsCacheName';
import { GUEST_USER, isGuestMode } from '@/lib/guestMode';

const AUTH_BASE_PATH = '/api/v1/cat-care/auth';

const SESSION_QUERY_KEY = ['session'];

export const SIGNED_OUT_KEY = 'cat-care:signed-out';

const SIGNED_IN_KEY = 'cat-care:signed-in';

export function wasSignedIn(): boolean {
  return localStorage.getItem(SIGNED_IN_KEY) !== null;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(
    `${AUTH_BASE_PATH}${path}`,
    body === undefined
      ? undefined
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  if (!response.ok) throw new Error(`login request failed: ${response.status}`);
  return (await response.json()) as T;
}

async function fetchSessionUser(): Promise<SessionUser | null> {
  if (isGuestMode) return GUEST_USER;
  const session = await authRequest<{ user: SessionUser } | null>('/get-session');
  if (session?.user) localStorage.setItem(SIGNED_IN_KEY, 'true');
  return session?.user ?? null;
}

export function useSession() {
  return useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchSessionUser,
    staleTime: Infinity,
    retry: false,
    networkMode: 'always',
  });
}

export async function refreshSession(): Promise<SessionUser | null> {
  await clearCachedData();
  const user = await fetchSessionUser();
  queryClient.setQueryData(SESSION_QUERY_KEY, user);
  return user;
}

async function clearCachedData() {
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0],
  });
  if ('caches' in window) await window.caches.delete(CATS_CACHE_NAME);
}

export async function clearSession() {
  queryClient.setQueryData(SESSION_QUERY_KEY, null);
  await clearCachedData();
}

export async function startGoogleSignIn() {
  const { reachable } = await authRequest<{ reachable: boolean }>('/service');
  if (!reachable) throw new Error('login service unreachable');
  const { url } = await authRequest<{ url: string }>('/sign-in/social', {
    provider: 'parker',
    callbackURL: '/login/callback',
    errorCallbackURL: '/login/callback',
  });
  window.location.assign(url);
}

export async function signOut() {
  await authRequest('/sign-out', {});
  sessionStorage.setItem(SIGNED_OUT_KEY, 'true');
  localStorage.removeItem(SIGNED_IN_KEY);
  await clearCachedData();
  window.location.replace('/');
}
