import { API_URL, assertLocalApiUrl } from './local-api';
import type { HousePlayerSession } from './fixtures';

export async function apiRequest<T>(
  session: HousePlayerSession,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const apiUrl = assertLocalApiUrl(API_URL);
  const response = await fetch(`${apiUrl.origin}/api/v1/cat-care${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: session.cookie,
      Origin: process.env.E2E_WEB_URL ?? 'http://localhost:5273',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${method} ${path} 失敗:${response.status} ${await response.text()}`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export interface CatRef {
  id: string;
  name: string;
}

export function createCat(session: HousePlayerSession, name: string): Promise<CatRef> {
  return apiRequest<CatRef>(session, 'POST', '/cats', { name });
}

export function createWeight(
  session: HousePlayerSession,
  catId: string,
  weightGrams: number,
  notes: string,
) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/weight-records`, {
    measuredAt: new Date().toISOString(),
    weightGrams,
    method: 'catScale',
    notes,
  });
}

export function createFluid(
  session: HousePlayerSession,
  catId: string,
  fields: {
    site: string;
    siteOther?: string;
    fluidType: string;
    fluidTypeOther?: string;
    volumeMl: number;
    notes?: string;
  },
) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/fluid-injections`, {
    injectedAt: new Date().toISOString(),
    ...fields,
  });
}

export function createBowel(
  session: HousePlayerSession,
  catId: string,
  fields: { recordedAt?: string; stoolType?: string; isAbnormal: boolean; notes?: string },
) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/bowel-movements`, {
    recordedAt: new Date().toISOString(),
    ...fields,
  });
}

export function createVomit(session: HousePlayerSession, catId: string) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/vomit-records`, {
    recordedAt: new Date().toISOString(),
    vomitType: 'hairball',
  });
}

export function createBloodwork(session: HousePlayerSession, catId: string) {
  return apiRequest<{ id: string }>(session, 'POST', `/cats/${catId}/bloodwork-records`, {
    recordedAt: new Date().toISOString(),
    glu: 105,
  });
}
