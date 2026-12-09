export const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  access_denied: '你取消了 Google 登入',
  google_auth_failed: 'Google 登入失敗,請再試一次',
  forbidden_app: '這個帳號沒有 cat-care 的使用權限',
  invalid_exchange_code: '登入連結已失效或已使用過,請重新登入',
};

export const UNKNOWN_LOGIN_ERROR_MESSAGE = '登入失敗,請重新登入';

export function loginErrorMessage(code: string | null): string {
  if (!code) return UNKNOWN_LOGIN_ERROR_MESSAGE;
  return LOGIN_ERROR_MESSAGES[code] ?? UNKNOWN_LOGIN_ERROR_MESSAGE;
}

export const HOUSE_PLAYER_NETWORK_ERROR_MESSAGE = '連不上登入服務,請確認 parker-api 有啟動';
export const EXCHANGE_NETWORK_ERROR_MESSAGE = '連不上登入服務,請稍後再試';

export function housePlayerLoginErrorMessage(status: number | null): string {
  switch (status) {
    case null:
      return HOUSE_PLAYER_NETWORK_ERROR_MESSAGE;
    case 401:
      return '帳號或密碼錯誤';
    case 404:
      return 'parker-api 沒有開啟 House Player(HOUSE_PLAYER_ENABLED)';
    case 403:
      return '這個身份沒有 cat-care 的使用權限';
    default:
      return '登入失敗,請稍後再試';
  }
}

export function exchangeErrorMessage(status: number | null, code: string | null): string {
  return status === null ? EXCHANGE_NETWORK_ERROR_MESSAGE : loginErrorMessage(code);
}
