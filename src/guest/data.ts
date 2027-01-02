import { z } from 'zod';
import {
  GetApiV1CatCareCatsCatIdBloodworkRecords200ItemStatus as BloodworkStatus,
  PostApiV1CatCareCatsCatIdBowelMovementsBodyStoolType as StoolType,
  PostApiV1CatCareCatsCatIdFluidInjectionsBodyFluidType as FluidType,
  PostApiV1CatCareCatsCatIdFluidInjectionsBodySite as FluidSite,
  PostApiV1CatCareCatsCatIdFeedingRecordsBodyFood as FeedingFood,
  PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType as VomitType,
  PostApiV1CatCareCatsCatIdWeightRecordsBodyMethod as WeightMethod,
} from '../api/generated/model';
import { GUEST_QUESTION_IDS } from '../i18n/messages/guestChat';
import { guestDemoText } from '../i18n/messages/guestDemo';

export const GUEST_DATA_VERSION = 1;

const text = z.union([z.string(), z.object({ zh: z.string(), en: z.string() })]);
const notes = text.nullable();
const base = { id: z.string(), catId: z.string(), at: z.string() };

export const recordSchema = z.discriminatedUnion('type', [
  z.object({
    ...base,
    type: z.literal('bowel'),
    stoolType: z.nativeEnum(StoolType).nullable(),
    isAbnormal: z.boolean(),
    notes,
  }),
  z.object({
    ...base,
    type: z.literal('weight'),
    weightGrams: z.number(),
    method: z.nativeEnum(WeightMethod).nullable(),
    notes,
  }),
  z.object({
    ...base,
    type: z.literal('vomit'),
    vomitType: z.nativeEnum(VomitType),
    vomitTypeOther: text.nullable(),
    notes,
  }),
  z.object({
    ...base,
    type: z.literal('feeding'),
    food: z.nativeEnum(FeedingFood),
    foodOther: text.nullable(),
    grams: z.number().positive().nullable(),
    portions: z.number().positive().nullable(),
    notes,
  }),
  z.object({
    ...base,
    type: z.literal('fluid'),
    site: z.nativeEnum(FluidSite),
    siteOther: text.nullable(),
    volumeMl: z.number(),
    fluidType: z.nativeEnum(FluidType),
    fluidTypeOther: text.nullable(),
    notes,
  }),
  z.object({
    ...base,
    type: z.literal('visit'),
    hospital: text.nullable(),
    reason: text.nullable(),
    vetAdvice: text.nullable(),
    medication: text.nullable(),
    nextVisitDate: z.string().nullable(),
    bloodworkRecordId: z.string().nullable().default(null),
  }),
  z.object({
    ...base,
    type: z.literal('bloodwork'),
    status: z.nativeEnum(BloodworkStatus),
    values: z.record(z.number().nullable()),
  }),
]);

export const catSchema = z.object({
  id: z.string(),
  name: text,
  birthdate: z.string().nullable(),
  notes,
  createdAt: z.string(),
});

export const adviceSchema = z.object({
  id: z.string(),
  catId: z.string(),
  bloodworkRecordIds: z.array(z.string()),
  createdAt: z.string(),
});

export const conversationSchema = z.object({
  id: z.string(),
  catId: z.string(),
  createdAt: z.string(),
  asked: z.array(z.object({ id: z.string(), questionId: z.enum(GUEST_QUESTION_IDS), at: z.string() })),
});

export const guestDataSchema = z.object({
  conversations: z.array(conversationSchema).default([]),
  advices: z.array(adviceSchema).default([]),
  cats: z.array(catSchema),
  records: z.array(recordSchema),
});

export type GuestText = z.infer<typeof text>;
export type GuestCat = z.infer<typeof catSchema>;
export type GuestRecord = z.infer<typeof recordSchema>;
export type GuestAdvice = z.infer<typeof adviceSchema>;
export type GuestConversation = z.infer<typeof conversationSchema>;
export type GuestData = z.infer<typeof guestDataSchema>;

export function visitInstant(visitDate: string): string {
  return new Date(`${visitDate}T12:00:00+08:00`).toISOString();
}

function taipeiDateOf(instant: string): string {
  return new Date(Date.parse(instant) + 8 * 3_600_000).toISOString().slice(0, 10);
}

export function createSeedData(now = Date.now()): GuestData {
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const catId = 'demo-cat';
  const bowel = (
    id: string,
    days: number,
    stoolType: 'normal' | 'soft' | 'watery' | 'bloody',
    note: GuestText | null = null,
  ): GuestRecord => ({
    id,
    catId,
    at: daysAgo(days),
    type: 'bowel',
    stoolType,
    isAbnormal: stoolType !== 'normal',
    notes: note,
  });
  const weight = (id: string, days: number, weightGrams: number, note: GuestText | null = null): GuestRecord => ({
    id,
    catId,
    at: daysAgo(days),
    type: 'weight',
    weightGrams,
    method: 'catScale',
    notes: note,
  });

  return {
    advices: [],
    conversations: [],
    cats: [
      {
        id: catId,
        name: guestDemoText.firstCatName,
        birthdate: daysAgo(365 * 9).slice(0, 10),
        notes: guestDemoText.firstCatNotes,
        createdAt: daysAgo(400),
      },
    ],
    records: [
      bowel('demo-bowel-1', 0, 'normal'),
      bowel('demo-bowel-2', 1, 'watery', guestDemoText.bowelNote),
      bowel('demo-bowel-3', 3, 'normal'),
      bowel('demo-bowel-4', 6, 'bloody'),
      bowel('demo-bowel-5', 40, 'soft'),
      weight('demo-weight-1', 2, 4200, guestDemoText.weightNote),
      weight('demo-weight-2', 16, 4260),
      weight('demo-weight-3', 45, 4350),
      ...(
        [
          ['demo-feeding-1', 0, 'dry', 10, null],
          ['demo-feeding-2', 1, 'can', null, 1],
          ['demo-feeding-3', 2, 'pouch', null, 0.5],
        ] as const
      ).map(([id, days, food, grams, portions]): GuestRecord => ({
        id,
        catId,
        at: daysAgo(days),
        type: 'feeding',
        food,
        foodOther: null,
        grams,
        portions,
        notes: null,
      })),
      {
        id: 'demo-vomit-1',
        catId,
        at: daysAgo(4),
        type: 'vomit',
        vomitType: 'hairball',
        vomitTypeOther: null,
        notes: guestDemoText.vomitNote,
      },
      {
        id: 'demo-fluid-1',
        catId,
        at: daysAgo(5),
        type: 'fluid',
        site: 'nape',
        siteOther: null,
        volumeMl: 100,
        fluidType: 'lactatedRingers',
        fluidTypeOther: null,
        notes: guestDemoText.fluidNote,
      },
      {
        id: 'demo-visit-1',
        catId,
        at: visitInstant(taipeiDateOf(daysAgo(10))),
        type: 'visit',
        hospital: guestDemoText.visitHospital,
        reason: guestDemoText.visitReason,
        vetAdvice: guestDemoText.visitAdvice,
        medication: null,
        nextVisitDate: taipeiDateOf(daysAgo(-20)),
        bloodworkRecordId: null,
      },
      {
        id: 'demo-bloodwork-1',
        catId,
        at: daysAgo(30),
        type: 'bloodwork',
        status: 'confirmed',
        values: { glu: 112, crea: 2.1, bun: 34, tp: 7.2, alb: 3.3, alt: 58, k: 4.1, wbc: 8.4, hct: 36, plt: 260 },
      },
    ],
  };
}
