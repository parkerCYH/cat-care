import { queryClient } from '@/api/queryClient';
import { API_BASE_URL, useAuthStore, type AuthSession } from '@/stores/authStore';

export class LoginRequestError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string | null,
  ) {
    super(`login request failed: ${status ?? 'network'} ${code ?? ''}`.trim());
  }
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new LoginRequestError(null, null);
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new LoginRequestError(response.status, payload.error ?? null);
  }
  return (await response.json()) as T;
}

const pendingExchanges = new Map<string, Promise<AuthSession>>();

export function exchangeLoginCode(code: string): Promise<AuthSession> {
  const pending = pendingExchanges.get(code);
  if (pending) return pending;
  const request = postJson<AuthSession>('/api/v1/auth/exchange', { code });
  pendingExchanges.set(code, request);
  return request;
}

export function loginHousePlayer(email: string, password: string): Promise<AuthSession> {
  return postJson<AuthSession>('/api/v1/auth/house-player/login', { email, password });
}

export function clearSession() {
  useAuthStore.getState().logout();
  queryClient.clear();
}

export async function signOut() {
  const { sessionToken } = useAuthStore.getState();
  clearSession();
  if (!sessionToken) return;
  try {
    await fetch(`${API_BASE_URL}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sessionToken}` },
      keepalive: true,
    });
  } catch {
    return;
  }
}
