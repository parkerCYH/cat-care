import type { Messages } from '@/i18n/messages';

export function loginErrorMessage(code: string | null, copy: Messages['login']): string {
  return code === 'access_denied' ? copy.accessDenied : copy.unknownError;
}
