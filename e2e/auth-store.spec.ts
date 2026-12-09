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

test.describe('loginError 訊息單元測試', () => {
  test('Google 登入每種錯誤碼與連不上登入服務都有對應訊息', async () => {
    const { loginErrorMessage, exchangeErrorMessage } = await import('../src/lib/loginError');

    expect(loginErrorMessage('google_auth_failed')).toBe('Google 登入失敗,請再試一次');
    expect(loginErrorMessage('invalid_exchange_code')).toBe('登入連結已失效或已使用過,請重新登入');
    expect(exchangeErrorMessage(null, null)).toBe('連不上登入服務,請稍後再試');
    expect(exchangeErrorMessage(400, 'invalid_exchange_code')).toBe('登入連結已失效或已使用過,請重新登入');
  });

  test('House Player 登入依狀態碼回對應訊息', async () => {
    const { housePlayerLoginErrorMessage } = await import('../src/lib/loginError');

    expect(housePlayerLoginErrorMessage(null)).toBe('連不上登入服務,請確認 parker-api 有啟動');
    expect(housePlayerLoginErrorMessage(401)).toBe('帳號或密碼錯誤');
    expect(housePlayerLoginErrorMessage(404)).toBe('parker-api 沒有開啟 House Player(HOUSE_PLAYER_ENABLED)');
    expect(housePlayerLoginErrorMessage(403)).toBe('這個身份沒有 cat-care 的使用權限');
    expect(housePlayerLoginErrorMessage(500)).toBe('登入失敗,請稍後再試');
  });
});
