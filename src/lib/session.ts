import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/api/queryClient';

export const AUTH_BASE_PATH = '/api/v1/cat-care/auth';
export const CATS_CACHE_NAME = 'cat-care-cats';

const SESSION_QUERY_KEY = ['session'];

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export class LoginRequestError extends Error {
  constructor(readonly status: number | null) {
    super(`login request failed: ${status ?? 'network'}`);
  }
}

async function authRequest<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(
      `${AUTH_BASE_PATH}${path}`,
      body === undefined
        ? undefined
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
    );
  } catch {
    throw new LoginRequestError(null);
  }
  if (!response.ok) throw new LoginRequestError(response.status);
  return (await response.json()) as T;
}

export async function fetchSessionUser(): Promise<SessionUser | null> {
  const session = await authRequest<{ user: SessionUser } | null>('/get-session');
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
  if (!reachable) throw new LoginRequestError(null);
  const { url } = await authRequest<{ url: string }>('/sign-in/social', {
    provider: 'parker',
    callbackURL: '/login/callback',
    errorCallbackURL: '/login/callback',
  });
  window.location.assign(url);
}

export async function signOut() {
  await authRequest('/sign-out', {});
  await clearSession();
}
