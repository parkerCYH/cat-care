const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  access_denied: '你取消了 Google 登入',
};

export const UNKNOWN_LOGIN_ERROR_MESSAGE = '登入失敗,請重新登入';
export const LOGIN_UNREACHABLE_MESSAGE = '連不上登入服務,請稍後再試';

export function loginErrorMessage(code: string | null): string {
  if (!code) return UNKNOWN_LOGIN_ERROR_MESSAGE;
  return LOGIN_ERROR_MESSAGES[code] ?? UNKNOWN_LOGIN_ERROR_MESSAGE;
}
