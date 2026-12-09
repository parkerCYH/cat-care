import { test, expect } from '@playwright/test';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
    clear: () => data.clear(),
    key: () => null,
    length: 0,
  };
}

test.describe('authStore 單元測試', () => {
  test.beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage(), configurable: true });
  });

  test('login 存 sessionToken 與 playerId,logout 清掉', async () => {
    const { useAuthStore } = await import('../src/stores/authStore');

    useAuthStore.getState().login({ sessionToken: 'token-1', playerId: 'player-1' });
    expect(useAuthStore.getState()).toMatchObject({
      sessionToken: 'token-1',
      playerId: 'player-1',
      isAuthenticated: true,
    });
    expect(localStorage.getItem('cat-care-auth')).toContain('token-1');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState()).toMatchObject({
      sessionToken: null,
      playerId: null,
      isAuthenticated: false,
    });
    expect(localStorage.getItem('cat-care-auth')).not.toContain('token-1');
  });
});

test.describe('loginErrorMessage 單元測試', () => {
  test('已知錯誤碼回對應訊息,未知或空值回預設訊息', async () => {
    const { loginErrorMessage, UNKNOWN_LOGIN_ERROR_MESSAGE } = await import('../src/lib/loginError');

    expect(loginErrorMessage('access_denied')).toBe('你取消了 Google 登入');
    expect(loginErrorMessage('forbidden_app')).toBe('這個帳號沒有 cat-care 的使用權限');
    expect(loginErrorMessage('whatever')).toBe(UNKNOWN_LOGIN_ERROR_MESSAGE);
    expect(loginErrorMessage(null)).toBe(UNKNOWN_LOGIN_ERROR_MESSAGE);
  });
});
