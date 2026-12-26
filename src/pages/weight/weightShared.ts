import { getMessages } from '@/i18n/language';
import type { GetApiV1CatCareCatsCatIdWeightRecords200ItemMethod } from '@/api/generated/model/getApiV1CatCareCatsCatIdWeightRecords200ItemMethod';

// "current user id" (owner check for issue #8's hidden edit/delete rule) now lives in the
// shared `useCurrentUserId()` hook at src/lib/currentUser.ts (phase-2 integration pass,
// issue #10) — this file used to have its own decode here that read a `sub`/`userId`/`id`
// claim that never actually appears on this backend's access token (only `playerId` does,
// see src/lib/currentUser.ts's comment), so it always resolved to null. Consolidated.

/** 後端固定存公克(weightGrams),前端顯示層換算成公斤,固定 2 位小數含尾端 0(2026-07-19 grilling 決議)。 */
export function formatKg(weightGrams: number): string {
  return `${(weightGrams / 1000).toFixed(2)}kg`;
}

export function gramsFromKgInput(weightKg: number): number {
  return Math.round(weightKg * 1000);
}

export function methodLabel(method: GetApiV1CatCareCatsCatIdWeightRecords200ItemMethod | null | undefined): string {
  const { weight, common } = getMessages();
  return method ? weight.methodLong[method] : common.notProvided;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(getMessages().common.locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** For <input type="datetime-local">: ISO string -> "YYYY-MM-DDTHH:mm" in local time. */
export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** For <input type="datetime-local">: local "YYYY-MM-DDTHH:mm" -> ISO string (UTC) for the API. */
export function fromDatetimeLocalValue(value: string): string {
  return new Date(value).toISOString();
}
