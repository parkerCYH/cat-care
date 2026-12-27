import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { toTaipeiDateParam } from '@/lib/date';
import type { GuestCat, GuestRecord, GuestText } from './data';
import type { createGuestStore } from './store';

export const GUEST_USER = { id: 'guest-user', name: 'Guest', email: 'guest@example.com', image: null };

type GuestStore = ReturnType<typeof createGuestStore>;
type Language = 'zh' | 'en';
type Body = Record<string, unknown>;

const RECORD_ROUTES = {
  'bowel-movements': { type: 'bowel', at: 'recordedAt', by: 'recordedBy' },
  'weight-records': { type: 'weight', at: 'measuredAt', by: 'measuredBy' },
  'vomit-records': { type: 'vomit', at: 'recordedAt', by: 'recordedBy' },
  'fluid-injections': { type: 'fluid', at: 'injectedAt', by: 'injectedBy' },
  'bloodwork-records': { type: 'bloodwork', at: 'recordedAt', by: 'recordedBy' },
} as const;

type RecordRoute = (typeof RECORD_ROUTES)[keyof typeof RECORD_ROUTES];

const RECORD_DEFAULTS = {
  bowel: { stoolType: null, isAbnormal: false, notes: null },
  weight: { method: null, notes: null },
  vomit: { vomitTypeOther: null, notes: null },
  fluid: { siteOther: null, fluidTypeOther: null, notes: null },
  bloodwork: { status: 'confirmed' },
} as const;

const TEXT_FIELDS = ['name', 'notes', 'vomitTypeOther', 'siteOther', 'fluidTypeOther'];

interface Reply {
  status: number;
  data: unknown;
}

const ok = (data: unknown, status = 200): Reply => ({ status, data });
const fail = (status: number): Reply => ({ status, data: { message: 'guest' } });

export function createGuestAdapter(store: GuestStore, getLanguage: () => Language): AxiosAdapter {
  const localize = (value: GuestText | null) =>
    value === null || typeof value === 'string' ? value : value[getLanguage()];

  const keepTranslations = (body: Body, existing: object | undefined): Body => {
    const previous = (existing ?? {}) as Record<string, GuestText | null>;
    return Object.fromEntries(
      Object.entries(body).map(([key, value]) => {
        const old = previous[key];
        const unchanged = TEXT_FIELDS.includes(key) && old != null && localize(old) === value;
        return [key, unchanged ? old : value];
      }),
    );
  };

  const toCat = (cat: GuestCat) => ({
    ...cat,
    name: localize(cat.name),
    notes: localize(cat.notes),
    archivedAt: null,
    chipPlayerId: GUEST_USER.id,
  });

  const toRecord = (record: GuestRecord, route: RecordRoute) => {
    const { at, ...rest } = record;
    const fields: Record<string, unknown> =
      record.type === 'bloodwork' ? { ...record.values, status: record.status } : { ...rest };
    delete fields.type;
    for (const key of TEXT_FIELDS) {
      if (key in fields) fields[key] = localize(fields[key] as GuestText | null);
    }
    return {
      ...fields,
      id: record.id,
      catId: record.catId,
      [route.at]: at,
      [route.by]: GUEST_USER.id,
      createdAt: at,
    };
  };

  const toTimelineItem = (record: GuestRecord) => {
    const base = { id: record.id, occurredAt: record.at };
    switch (record.type) {
      case 'bowel':
        return { ...base, type: record.type, stoolType: record.stoolType, isAbnormal: record.isAbnormal };
      case 'weight':
        return { ...base, type: record.type, weightGrams: record.weightGrams, method: record.method };
      case 'vomit':
        return { ...base, type: record.type, vomitType: record.vomitType, vomitTypeOther: localize(record.vomitTypeOther) };
      case 'fluid':
        return {
          ...base,
          type: record.type,
          site: record.site,
          siteOther: localize(record.siteOther),
          volumeMl: record.volumeMl,
        };
      case 'bloodwork':
        return { ...base, type: record.type, status: record.status };
    }
  };

  const inRange = (at: string, params: Body) => {
    const date = toTaipeiDateParam(at);
    return (!params.from || date >= String(params.from)) && (!params.to || date <= String(params.to));
  };

  const recordsOf = (catId: string) =>
    store
      .getState()
      .records.filter((record) => record.catId === catId)
      .sort((a, b) => b.at.localeCompare(a.at));

  const handleCats = (method: string, catId: string | undefined, body: Body): Reply => {
    const { cats, saveCat, removeCat } = store.getState();
    const existing = cats.find((cat) => cat.id === catId);
    if (!catId && method === 'get') return ok(cats.map(toCat));
    if (!catId && method === 'post') {
      const cat = {
        birthdate: null,
        notes: null,
        ...body,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      } as GuestCat;
      saveCat(cat);
      return ok(toCat(cat), 201);
    }
    if (!existing) return fail(404);
    if (method === 'get') return ok(toCat(existing));
    if (method === 'patch') {
      const cat = { ...existing, ...keepTranslations(body, existing) } as GuestCat;
      saveCat(cat);
      return ok(toCat(cat));
    }
    if (method === 'delete') {
      removeCat(existing.id);
      return ok({});
    }
    return fail(501);
  };

  const handleRecords = (
    method: string,
    catId: string,
    route: RecordRoute,
    id: string | undefined,
    body: Body,
    params: Body,
  ): Reply => {
    const { saveRecord, removeRecord } = store.getState();
    const records = recordsOf(catId).filter((record) => record.type === route.type);
    const existing = records.find((record) => record.id === id);
    const write = (current: GuestRecord | undefined) => {
      const { [route.at]: at, ...input } = body;
      const common = {
        id: current?.id ?? crypto.randomUUID(),
        catId,
        type: route.type,
        at: (at as string | undefined) ?? current?.at ?? new Date().toISOString(),
      };
      let record: GuestRecord;
      if (route.type === 'bloodwork') {
        const { status, ...values } = input;
        const previous = current?.type === 'bloodwork' ? current : undefined;
        record = {
          ...common,
          status: status ?? previous?.status ?? RECORD_DEFAULTS.bloodwork.status,
          values: { ...previous?.values, ...values },
        } as GuestRecord;
      } else {
        record = {
          ...(current ?? RECORD_DEFAULTS[route.type]),
          ...keepTranslations(input, current),
          ...common,
        } as GuestRecord;
      }
      saveRecord(record);
      return toRecord(record, route);
    };

    if (!id && method === 'get') {
      return ok(records.filter((record) => inRange(record.at, params)).map((record) => toRecord(record, route)));
    }
    if (!id && method === 'post') return ok(write(undefined), 201);
    if (!existing) return fail(404);
    if (method === 'patch') return ok(write(existing));
    if (method === 'delete') {
      removeRecord(existing.id);
      return ok({});
    }
    return fail(501);
  };

  const handle = (config: InternalAxiosRequestConfig): Reply => {
    const method = (config.method ?? 'get').toLowerCase();
    const match = /^\/api\/v1\/cat-care\/cats(?:\/([^/]+))?(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(config.url ?? '');
    if (!match) return fail(501);
    const [, catId, resource, id] = match;
    const body = (typeof config.data === 'string' ? JSON.parse(config.data) : (config.data ?? {})) as Body;
    const params = (config.params ?? {}) as Body;

    if (!resource) return handleCats(method, catId, body);
    if (!store.getState().cats.some((cat) => cat.id === catId)) return fail(404);
    if (resource === 'players' && method === 'get' && !id) return ok([GUEST_USER]);
    if (resource === 'timeline' && method === 'get') {
      const records = recordsOf(catId);
      const older = records.find((record) => params.from && toTaipeiDateParam(record.at) < String(params.from));
      return ok({
        items: records.filter((record) => inRange(record.at, params)).map(toTimelineItem),
        previousDate: older ? toTaipeiDateParam(older.at) : null,
      });
    }
    if (resource in RECORD_ROUTES) {
      return handleRecords(method, catId, RECORD_ROUTES[resource as keyof typeof RECORD_ROUTES], id, body, params);
    }
    return fail(501);
  };

  return async (config) => {
    const { status, data } = handle(config);
    const response: AxiosResponse = { status, statusText: String(status), data, headers: {}, config };
    if (status >= 400) throw new AxiosError(`guest ${status}`, AxiosError.ERR_BAD_REQUEST, config, null, response);
    return response;
  };
}
