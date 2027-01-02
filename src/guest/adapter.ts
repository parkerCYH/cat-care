import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type {
  GetApiV1CatCareCats200Item,
  GetApiV1CatCareCatsCatIdBloodworkRecords200Item,
  GetApiV1CatCareCatsCatIdBowelMovements200Item,
  GetApiV1CatCareCatsCatIdConversations200Item,
  GetApiV1CatCareCatsCatIdConversationsIdMessages200Item,
  GetApiV1CatCareCatsCatIdFluidInjections200Item,
  GetApiV1CatCareCatsCatIdPlayers200Item,
  GetApiV1CatCareCatsCatIdTimeline200,
  GetApiV1CatCareCatsCatIdTimeline200ItemsItem,
  GetApiV1CatCareCatsCatIdFeedingRecords200Item,
  GetApiV1CatCareCatsCatIdVomitRecords200Item,
  GetApiV1CatCareCatsCatIdWeightRecords200Item,
  PostApiV1CatCareCatsCatIdBloodworkRecordsHealthAdvice200,
} from '@/api/generated/model';
import { guestBloodworkText } from '@/i18n/messages/guestBloodwork';
import { guestChatText } from '@/i18n/messages/guestChat';
import { guestDemoText } from '@/i18n/messages/guestDemo';
import { toTaipeiDateParam } from '@/lib/date';
import { GUEST_USER } from '@/lib/guestMode';
import { ADVICE_RECORD_MAX } from '../../server/shared/advice-limit';
import { catSchema, recordSchema, visitInstant, type GuestAdvice, type GuestCat, type GuestConversation, type GuestRecord, type GuestText } from './data';
import type { createGuestStore } from './store';

type GuestStore = ReturnType<typeof createGuestStore>;
type Language = 'zh' | 'en';
type Body = Record<string, unknown>;

const RECORD_ROUTES = {
  'bowel-movements': { type: 'bowel', at: 'recordedAt' },
  'weight-records': { type: 'weight', at: 'measuredAt' },
  'vomit-records': { type: 'vomit', at: 'recordedAt' },
  'feeding-records': { type: 'feeding', at: 'recordedAt' },
  'fluid-injections': { type: 'fluid', at: 'injectedAt' },
  'bloodwork-records': { type: 'bloodwork', at: 'recordedAt' },
  'visit-records': { type: 'visit', at: 'visitDate' },
} as const;

type RecordRoute = (typeof RECORD_ROUTES)[keyof typeof RECORD_ROUTES];

const RECORD_DEFAULTS = {
  bowel: { stoolType: null, isAbnormal: false, notes: null },
  weight: { method: null, notes: null },
  vomit: { vomitTypeOther: null, notes: null },
  feeding: { foodOther: null, grams: null, portions: null, notes: null },
  fluid: { siteOther: null, fluidTypeOther: null, notes: null },
  bloodwork: { status: 'confirmed' },
  visit: { hospital: null, reason: null, vetAdvice: null, medication: null, nextVisitDate: null, bloodworkRecordId: null },
} as const;

const TEXT_FIELDS = ['name', 'notes', 'vomitTypeOther', 'foodOther', 'siteOther', 'fluidTypeOther', 'hospital', 'reason', 'vetAdvice', 'medication'];

interface Reply {
  status: number;
  data: unknown;
}

const ok = (data: unknown, status = 200): Reply => ({ status, data });
const fail = (status: number): Reply => ({ status, data: { message: 'guest' } });

export function createGuestAdapter(store: GuestStore, getLanguage: () => Language): AxiosAdapter {
  const localizeText = (value: GuestText) => (typeof value === 'string' ? value : value[getLanguage()]);
  const localize = (value: GuestText | null) => (value === null ? null : localizeText(value));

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

  const toCat = (cat: GuestCat): GetApiV1CatCareCats200Item => ({
    ...cat,
    name: localizeText(cat.name),
    notes: localize(cat.notes),
    archivedAt: null,
    chipPlayerId: GUEST_USER.id,
  });

  const toRecord = (record: GuestRecord) => {
    const common = { id: record.id, catId: record.catId, createdAt: record.at };
    const recorded = { ...common, recordedAt: record.at, recordedBy: GUEST_USER.id };
    switch (record.type) {
      case 'bowel':
        return {
          ...recorded,
          stoolType: record.stoolType,
          isAbnormal: record.isAbnormal,
          notes: localize(record.notes),
        } satisfies GetApiV1CatCareCatsCatIdBowelMovements200Item;
      case 'weight':
        return {
          ...common,
          measuredAt: record.at,
          measuredBy: GUEST_USER.id,
          weightGrams: record.weightGrams,
          method: record.method,
          notes: localize(record.notes),
        } satisfies GetApiV1CatCareCatsCatIdWeightRecords200Item;
      case 'vomit':
        return {
          ...recorded,
          vomitType: record.vomitType,
          vomitTypeOther: localize(record.vomitTypeOther),
          notes: localize(record.notes),
        } satisfies GetApiV1CatCareCatsCatIdVomitRecords200Item;
      case 'feeding':
        return {
          ...recorded,
          food: record.food,
          foodOther: localize(record.foodOther),
          grams: record.grams,
          portions: record.portions,
          notes: localize(record.notes),
        } satisfies GetApiV1CatCareCatsCatIdFeedingRecords200Item;
      case 'fluid':
        return {
          ...common,
          injectedAt: record.at,
          injectedBy: GUEST_USER.id,
          site: record.site,
          siteOther: localize(record.siteOther),
          volumeMl: record.volumeMl,
          fluidType: record.fluidType,
          fluidTypeOther: localize(record.fluidTypeOther),
          notes: localize(record.notes),
        } satisfies GetApiV1CatCareCatsCatIdFluidInjections200Item;
      case 'visit':
        return {
          ...common,
          visitDate: toTaipeiDateParam(record.at),
          hospital: localize(record.hospital),
          reason: localize(record.reason),
          vetAdvice: localize(record.vetAdvice),
          medication: localize(record.medication),
          nextVisitDate: record.nextVisitDate,
          bloodworkRecordId: record.bloodworkRecordId,
          recordedBy: GUEST_USER.id,
          recordedByName: localizeText(guestDemoText.userName),
        };
      case 'bloodwork':
        return {
          ...record.values,
          ...recorded,
          status: record.status,
        } satisfies GetApiV1CatCareCatsCatIdBloodworkRecords200Item;
    }
  };

  const toTimelineItem = (record: GuestRecord): GetApiV1CatCareCatsCatIdTimeline200ItemsItem => {
    const base = { id: record.id, occurredAt: record.at };
    switch (record.type) {
      case 'bowel':
        return { ...base, type: record.type, stoolType: record.stoolType, isAbnormal: record.isAbnormal };
      case 'weight':
        return { ...base, type: record.type, weightGrams: record.weightGrams, method: record.method };
      case 'vomit':
        return { ...base, type: record.type, vomitType: record.vomitType, vomitTypeOther: localize(record.vomitTypeOther) };
      case 'feeding':
        return {
          ...base,
          type: record.type,
          food: record.food,
          foodOther: localize(record.foodOther),
          grams: record.grams,
          portions: record.portions,
        };
      case 'fluid':
        return {
          ...base,
          type: record.type,
          site: record.site,
          siteOther: localize(record.siteOther),
          volumeMl: record.volumeMl,
        };
      case 'visit':
        return { ...base, type: record.type, hospital: localize(record.hospital), reason: localize(record.reason) };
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

  const writeCat = (candidate: object, status = 200): Reply => {
    const parsed = catSchema.safeParse(candidate);
    if (!parsed.success) return fail(400);
    store.getState().saveCat(parsed.data);
    return ok(toCat(parsed.data), status);
  };

  const handleCats = (method: string, catId: string | undefined, body: Body): Reply => {
    const { cats, removeCat } = store.getState();
    const existing = cats.find((cat) => cat.id === catId);
    if (!catId && method === 'get') return ok(cats.map(toCat));
    if (!catId && method === 'post') {
      return writeCat(
        { birthdate: null, notes: null, ...body, id: crypto.randomUUID(), createdAt: new Date().toISOString() },
        201,
      );
    }
    if (!existing) return fail(404);
    if (method === 'get') return ok(toCat(existing));
    if (method === 'patch') return writeCat({ ...existing, ...keepTranslations(body, existing) });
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
    const write = (current: GuestRecord | undefined, status = 200): Reply => {
      const { [route.at]: at, ...input } = body;
      const common = {
        id: current?.id ?? crypto.randomUUID(),
        catId,
        type: route.type,
        at:
          (route.type === 'visit' && at ? visitInstant(at as string) : (at as string | undefined)) ??
          current?.at ??
          new Date().toISOString(),
      };
      let candidate: object;
      if (route.type === 'bloodwork') {
        const { status: nextStatus, ...values } = input;
        const previous = current?.type === 'bloodwork' ? current : undefined;
        candidate = {
          ...common,
          status: nextStatus ?? previous?.status ?? RECORD_DEFAULTS.bloodwork.status,
          values: { ...previous?.values, ...values },
        };
      } else {
        candidate = {
          ...(current ?? RECORD_DEFAULTS[route.type]),
          ...(route.type === 'feeding' && input.food ? { foodOther: null, grams: null, portions: null } : {}),
          ...keepTranslations(input, current),
          ...common,
        };
      }
      const parsed = recordSchema.safeParse(candidate);
      if (!parsed.success) return fail(400);
      saveRecord(parsed.data);
      return ok(toRecord(parsed.data), status);
    };

    if (!id && method === 'get') {
      return ok(records.filter((record) => inRange(record.at, params)).map(toRecord));
    }
    if (!id && method === 'post') return write(undefined, 201);
    if (!existing) return fail(404);
    if (method === 'patch') return write(existing);
    if (method === 'delete') {
      removeRecord(existing.id);
      return ok({});
    }
    return fail(501);
  };

  const toAdvice = ({ id, bloodworkRecordIds, createdAt }: GuestAdvice) =>
    ({
      id,
      bloodworkRecordIds,
      createdAt,
      requestedBy: GUEST_USER.id,
      advice: guestBloodworkText.advice[getLanguage()],
    }) satisfies PostApiV1CatCareCatsCatIdBloodworkRecordsHealthAdvice200;

  const isBloodworkOf = (catId: string, recordId: string) =>
    recordsOf(catId).some((record) => record.type === 'bloodwork' && record.id === recordId);

  const createAdvice = (catId: string, body: Body): Reply => {
    const ids = (body.bloodworkRecordIds ?? []) as string[];
    if (ids.length === 0 || ids.length > ADVICE_RECORD_MAX) return fail(400);
    if (!ids.every((recordId) => isBloodworkOf(catId, recordId))) return fail(404);
    const advice = { id: crypto.randomUUID(), catId, bloodworkRecordIds: ids, createdAt: new Date().toISOString() };
    store.getState().saveAdvice(advice);
    return ok(toAdvice(advice));
  };

  const listAdvice = (catId: string, recordId: string): Reply => {
    if (!isBloodworkOf(catId, recordId)) return fail(404);
    const advices = store.getState().advices.filter((advice) => advice.bloodworkRecordIds.includes(recordId));
    return ok(advices.map(toAdvice));
  };

  const toConversation = ({ id, catId, createdAt }: GuestConversation) =>
    ({ id, catId, createdAt, createdBy: GUEST_USER.id }) satisfies GetApiV1CatCareCatsCatIdConversations200Item;

  const toMessages = ({ id: conversationId, asked }: GuestConversation) =>
    asked.flatMap(({ id, questionId, at }) => {
      const { question, answer } = guestChatText.questions[questionId];
      const common = { conversationId, createdAt: at };
      return [
        { ...common, id: `${id}-user`, role: 'user', content: question[getLanguage()] },
        { ...common, id: `${id}-assistant`, role: 'assistant', content: answer[getLanguage()] },
      ] satisfies GetApiV1CatCareCatsCatIdConversationsIdMessages200Item[];
    });

  const handleConversations = (method: string, catId: string, id: string | undefined, subResource: string | undefined): Reply => {
    const { conversations, saveConversation } = store.getState();
    const own = conversations.filter((conversation) => conversation.catId === catId);
    if (!id && method === 'get') return ok(own.map(toConversation));
    if (!id && method === 'post') {
      const conversation = { id: crypto.randomUUID(), catId, createdAt: new Date().toISOString(), asked: [] };
      saveConversation(conversation);
      return ok(toConversation(conversation), 201);
    }
    if (subResource !== 'messages' || method !== 'get') return fail(501);
    const conversation = own.find((item) => item.id === id);
    return conversation ? ok(toMessages(conversation)) : fail(404);
  };

  const handle = (config: InternalAxiosRequestConfig): Reply => {
    const method = (config.method ?? 'get').toLowerCase();
    const match = /^\/api\/v1\/cat-care\/cats(?:\/([^/]+))?(?:\/([^/]+))?(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(config.url ?? '');
    if (!match) return fail(501);
    const [, catId, resource, id, subResource] = match;
    const body = (typeof config.data === 'string' ? JSON.parse(config.data) : (config.data ?? {})) as Body;
    const params = (config.params ?? {}) as Body;

    if (!resource) return handleCats(method, catId, body);
    if (!store.getState().cats.some((cat) => cat.id === catId)) return fail(404);
    if (resource === 'players' && method === 'get' && !id) {
      const { id: userId, email } = GUEST_USER;
      const player: GetApiV1CatCareCatsCatIdPlayers200Item = { id: userId, email, name: localizeText(guestDemoText.userName) };
      return ok([player]);
    }
    if (resource === 'timeline' && method === 'get') {
      const records = recordsOf(catId);
      const older = records.find((record) => params.from && toTaipeiDateParam(record.at) < String(params.from));
      const timeline: GetApiV1CatCareCatsCatIdTimeline200 = {
        items: records.filter((record) => inRange(record.at, params)).map(toTimelineItem),
        previousDate: older ? toTaipeiDateParam(older.at) : null,
      };
      return ok(timeline);
    }
    if (resource === 'bloodwork-records' && id === 'health-advice' && !subResource && method === 'post') {
      return createAdvice(catId, body);
    }
    if (resource === 'bloodwork-records' && id && subResource === 'health-advice' && method === 'get') {
      return listAdvice(catId, id);
    }
    if (resource === 'conversations') return handleConversations(method, catId, id, subResource);
    if (subResource) return fail(501);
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
