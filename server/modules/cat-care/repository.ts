import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "../../shared/db.js";
import {
  aiUsages,
  bloodworkJobs,
  bloodworkRecords,
  conversations,
  healthAdvice,
  healthAdviceBloodworkRecords,
  messages,
  bowelMovements,
  catPlayers,
  cats,
  feedingRecords,
  fluidInjections,
  vomitRecords,
  weightRecords,
  visitRecords,
} from "./schema.js";
import type { HealthAdviceContent, MessageRole, BloodworkStatus, BloodworkValues, FluidSite, FluidType, Method, StoolType, VomitType } from "./schema.js";

export async function createCat(input: {
  name: string;
  birthdate?: string;
  notes?: string;
  creatorPlayerId: string;
}) {
  return db.transaction(async (tx) => {
    const [cat] = await tx
      .insert(cats)
      .values({ name: input.name, birthdate: input.birthdate, notes: input.notes })
      .returning();

    await tx.insert(catPlayers).values({ catId: cat.id, playerId: input.creatorPlayerId });

    return cat;
  });
}

export async function isCatMember(catId: string, playerId: string): Promise<boolean> {
  const [row] = await db
    .select({ catId: catPlayers.catId })
    .from(catPlayers)
    .where(and(eq(catPlayers.catId, catId), eq(catPlayers.playerId, playerId)))
    .limit(1);
  return Boolean(row);
}

export async function listCatsForPlayer(playerId: string) {
  return db
    .select({
      id: cats.id,
      name: cats.name,
      birthdate: cats.birthdate,
      notes: cats.notes,
      chipPlayerId: cats.chipPlayerId,
      createdAt: cats.createdAt,
    })
    .from(cats)
    .innerJoin(catPlayers, eq(catPlayers.catId, cats.id))
    .where(and(eq(catPlayers.playerId, playerId), isNull(cats.archivedAt)));
}

export async function findActiveCatById(catId: string) {
  const [cat] = await db
    .select({
      id: cats.id,
      name: cats.name,
      birthdate: cats.birthdate,
      notes: cats.notes,
      chipPlayerId: cats.chipPlayerId,
      createdAt: cats.createdAt,
    })
    .from(cats)
    .where(and(eq(cats.id, catId), isNull(cats.archivedAt)))
    .limit(1);
  return cat;
}

export async function findCatById(catId: string) {
  const [cat] = await db.select().from(cats).where(eq(cats.id, catId)).limit(1);
  return cat;
}

export async function updateCat(
  catId: string,
  patch: { name?: string; birthdate?: string | null; notes?: string | null },
) {
  const [cat] = await db.update(cats).set(patch).where(eq(cats.id, catId)).returning();
  return cat;
}

export async function archiveCat(catId: string) {
  const [cat] = await db
    .update(cats)
    .set({ archivedAt: new Date() })
    .where(eq(cats.id, catId))
    .returning();
  return cat;
}

export async function addCatPlayer(catId: string, playerId: string): Promise<void> {
  await db.insert(catPlayers).values({ catId, playerId }).onConflictDoNothing();
}

export async function removeCatPlayer(catId: string, playerId: string): Promise<void> {
  await db.delete(catPlayers).where(and(eq(catPlayers.catId, catId), eq(catPlayers.playerId, playerId)));
}

export async function countCatPlayers(catId: string): Promise<number> {
  const rows = await db.select({ playerId: catPlayers.playerId }).from(catPlayers).where(eq(catPlayers.catId, catId));
  return rows.length;
}

export async function listCatPlayerIds(catId: string): Promise<string[]> {
  const rows = await db.select({ playerId: catPlayers.playerId }).from(catPlayers).where(eq(catPlayers.catId, catId));
  return rows.map((row) => row.playerId);
}

export async function setChipPlayer(catId: string, playerId: string) {
  const [cat] = await db
    .update(cats)
    .set({ chipPlayerId: playerId })
    .where(eq(cats.id, catId))
    .returning();
  return cat;
}


export async function createFeedingRecord(input: typeof feedingRecords.$inferInsert) {
  const [row] = await db.insert(feedingRecords).values(input).returning();
  return row!;
}

export async function listFeedingRecords(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(feedingRecords.catId, catId)];
  if (range?.from) conditions.push(gte(feedingRecords.recordedAt, range.from));
  if (range?.to) conditions.push(lte(feedingRecords.recordedAt, range.to));
  return db
    .select()
    .from(feedingRecords)
    .where(and(...conditions))
    .orderBy(desc(feedingRecords.recordedAt));
}

export async function findFeedingRecordById(id: string) {
  const [row] = await db.select().from(feedingRecords).where(eq(feedingRecords.id, id)).limit(1);
  return row;
}

export async function updateFeedingRecord(id: string, patch: Partial<typeof feedingRecords.$inferInsert>) {
  const [row] = await db.update(feedingRecords).set(patch).where(eq(feedingRecords.id, id)).returning();
  return row!;
}

export async function deleteFeedingRecord(id: string): Promise<void> {
  await db.delete(feedingRecords).where(eq(feedingRecords.id, id));
}

export async function createBowelMovement(input: {
  catId: string;
  recordedBy: string;
  recordedAt: Date;
  stoolType?: StoolType;
  isAbnormal?: boolean;
  notes?: string;
}) {
  const [row] = await db.insert(bowelMovements).values(input).returning();
  return row;
}

export async function listBowelMovements(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(bowelMovements.catId, catId)];
  if (range?.from) conditions.push(gte(bowelMovements.recordedAt, range.from));
  if (range?.to) conditions.push(lte(bowelMovements.recordedAt, range.to));

  return db
    .select()
    .from(bowelMovements)
    .where(and(...conditions))
    .orderBy(desc(bowelMovements.recordedAt));
}

export async function findBowelMovementById(id: string) {
  const [row] = await db.select().from(bowelMovements).where(eq(bowelMovements.id, id)).limit(1);
  return row;
}

export async function updateBowelMovement(
  id: string,
  patch: { recordedAt?: Date; stoolType?: StoolType; isAbnormal?: boolean; notes?: string },
) {
  const [row] = await db.update(bowelMovements).set(patch).where(eq(bowelMovements.id, id)).returning();
  return row;
}

export async function deleteBowelMovement(id: string): Promise<void> {
  await db.delete(bowelMovements).where(eq(bowelMovements.id, id));
}

export async function createWeightRecord(input: {
  catId: string;
  measuredBy: string;
  measuredAt: Date;
  weightGrams: number;
  method?: Method;
  notes?: string;
}) {
  const [row] = await db.insert(weightRecords).values(input).returning();
  return row;
}

export async function listWeightRecords(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(weightRecords.catId, catId)];
  if (range?.from) conditions.push(gte(weightRecords.measuredAt, range.from));
  if (range?.to) conditions.push(lte(weightRecords.measuredAt, range.to));

  return db
    .select()
    .from(weightRecords)
    .where(and(...conditions))
    .orderBy(desc(weightRecords.measuredAt));
}

export async function findWeightRecordById(id: string) {
  const [row] = await db.select().from(weightRecords).where(eq(weightRecords.id, id)).limit(1);
  return row;
}

export async function updateWeightRecord(
  id: string,
  patch: { measuredAt?: Date; weightGrams?: number; method?: Method; notes?: string | null },
) {
  const [row] = await db.update(weightRecords).set(patch).where(eq(weightRecords.id, id)).returning();
  return row;
}

export async function deleteWeightRecord(id: string): Promise<void> {
  await db.delete(weightRecords).where(eq(weightRecords.id, id));
}

export async function createVomitRecord(input: {
  catId: string;
  recordedBy: string;
  recordedAt: Date;
  vomitType: VomitType;
  vomitTypeOther?: string;
  notes?: string;
}) {
  const [row] = await db.insert(vomitRecords).values(input).returning();
  return row!;
}

export async function listVomitRecords(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(vomitRecords.catId, catId)];
  if (range?.from) conditions.push(gte(vomitRecords.recordedAt, range.from));
  if (range?.to) conditions.push(lte(vomitRecords.recordedAt, range.to));

  return db
    .select()
    .from(vomitRecords)
    .where(and(...conditions))
    .orderBy(desc(vomitRecords.recordedAt));
}

export async function findVomitRecordById(id: string) {
  const [row] = await db.select().from(vomitRecords).where(eq(vomitRecords.id, id)).limit(1);
  return row;
}

export async function updateVomitRecord(
  id: string,
  patch: {
    recordedAt?: Date;
    vomitType?: VomitType;
    vomitTypeOther?: string | null;
    notes?: string;
  },
) {
  const [row] = await db.update(vomitRecords).set(patch).where(eq(vomitRecords.id, id)).returning();
  return row!;
}

export async function deleteVomitRecord(id: string): Promise<void> {
  await db.delete(vomitRecords).where(eq(vomitRecords.id, id));
}

export async function createFluidInjection(input: {
  catId: string;
  injectedBy: string;
  injectedAt: Date;
  site: FluidSite;
  siteOther?: string;
  volumeMl: number;
  fluidType: FluidType;
  fluidTypeOther?: string;
  notes?: string;
}) {
  const [row] = await db.insert(fluidInjections).values(input).returning();
  return row;
}

export async function listFluidInjections(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(fluidInjections.catId, catId)];
  if (range?.from) conditions.push(gte(fluidInjections.injectedAt, range.from));
  if (range?.to) conditions.push(lte(fluidInjections.injectedAt, range.to));

  return db
    .select()
    .from(fluidInjections)
    .where(and(...conditions))
    .orderBy(desc(fluidInjections.injectedAt));
}

export async function findFluidInjectionById(id: string) {
  const [row] = await db.select().from(fluidInjections).where(eq(fluidInjections.id, id)).limit(1);
  return row;
}

export async function updateFluidInjection(
  id: string,
  patch: {
    injectedAt?: Date;
    site?: FluidSite;
    siteOther?: string | null;
    volumeMl?: number;
    fluidType?: FluidType;
    fluidTypeOther?: string | null;
    notes?: string | null;
  },
) {
  const [row] = await db.update(fluidInjections).set(patch).where(eq(fluidInjections.id, id)).returning();
  return row;
}

export async function deleteFluidInjection(id: string): Promise<void> {
  await db.delete(fluidInjections).where(eq(fluidInjections.id, id));
}

export async function createBloodworkRecord(
  input: {
    catId: string;
    recordedBy: string;
    recordedAt: Date;
    status: BloodworkStatus;
  } & BloodworkValues,
) {
  const [row] = await db.insert(bloodworkRecords).values(input).returning();
  return row;
}

export async function listBloodworkRecords(catId: string, range?: { from?: Date; to?: Date }) {
  const conditions = [eq(bloodworkRecords.catId, catId)];
  if (range?.from) conditions.push(gte(bloodworkRecords.recordedAt, range.from));
  if (range?.to) conditions.push(lte(bloodworkRecords.recordedAt, range.to));

  return db
    .select()
    .from(bloodworkRecords)
    .where(and(...conditions))
    .orderBy(desc(bloodworkRecords.recordedAt));
}

export async function findBloodworkRecordById(id: string) {
  const [row] = await db.select().from(bloodworkRecords).where(eq(bloodworkRecords.id, id)).limit(1);
  return row;
}

export async function updateBloodworkRecord(
  id: string,
  patch: { recordedAt?: Date; status?: BloodworkStatus } & BloodworkValues,
) {
  const [row] = await db.update(bloodworkRecords).set(patch).where(eq(bloodworkRecords.id, id)).returning();
  return row;
}

export async function deleteBloodworkRecord(id: string): Promise<void> {
  await db.delete(bloodworkRecords).where(eq(bloodworkRecords.id, id));
}

const timelineSources = {
  bowel: { table: bowelMovements, time: bowelMovements.recordedAt },
  feeding: { table: feedingRecords, time: feedingRecords.recordedAt },
  vomit: { table: vomitRecords, time: vomitRecords.recordedAt },
  fluid: { table: fluidInjections, time: fluidInjections.injectedAt },
  weight: { table: weightRecords, time: weightRecords.measuredAt },
  bloodwork: { table: bloodworkRecords, time: bloodworkRecords.recordedAt },
};

export async function listTimelineRecords(catId: string, from: Date, to: Date) {
  const { bowel, feeding, vomit, fluid, weight, bloodwork } = timelineSources;
  const inRange = (source: { table: { catId: AnyPgColumn }; time: AnyPgColumn }) =>
    and(eq(source.table.catId, catId), gte(source.time, from), lte(source.time, to));
  return Promise.all([
    db
      .select({
        id: bowelMovements.id,
        occurredAt: bowel.time,
        stoolType: bowelMovements.stoolType,
        isAbnormal: bowelMovements.isAbnormal,
      })
      .from(bowel.table)
      .where(inRange(bowel)),
    db
      .select({
        id: vomitRecords.id,
        occurredAt: vomit.time,
        vomitType: vomitRecords.vomitType,
        vomitTypeOther: vomitRecords.vomitTypeOther,
      })
      .from(vomit.table)
      .where(inRange(vomit)),
    db
      .select({
        id: fluidInjections.id,
        occurredAt: fluid.time,
        site: fluidInjections.site,
        siteOther: fluidInjections.siteOther,
        volumeMl: fluidInjections.volumeMl,
      })
      .from(fluid.table)
      .where(inRange(fluid)),
    db
      .select({
        id: weightRecords.id,
        occurredAt: weight.time,
        weightGrams: weightRecords.weightGrams,
        method: weightRecords.method,
      })
      .from(weight.table)
      .where(inRange(weight)),
    db
      .select({ id: bloodworkRecords.id, occurredAt: bloodwork.time, status: bloodworkRecords.status })
      .from(bloodwork.table)
      .where(inRange(bloodwork)),
    db
      .select({
        id: feedingRecords.id,
        occurredAt: feeding.time,
        food: feedingRecords.food,
        foodOther: feedingRecords.foodOther,
        grams: feedingRecords.grams,
        portions: feedingRecords.portions,
      })
      .from(feeding.table)
      .where(inRange(feeding)),
  ]);
}

export async function findLatestRecordTimeBefore(catId: string, before: Date): Promise<Date | null> {
  const latest = await Promise.all(
    Object.values(timelineSources).map(({ table, time }) =>
      db
        .select({ time })
        .from(table)
        .where(and(eq(table.catId, catId), lt(time, before)))
        .orderBy(desc(time))
        .limit(1),
    ),
  );
  const times = latest.flat().map((row) => row.time.getTime());
  return times.length > 0 ? new Date(Math.max(...times)) : null;
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function createBloodworkJob(catId: string, requestedBy: string): Promise<string> {
  const [row] = await db
    .insert(bloodworkJobs)
    .values({ catId, requestedBy, status: "processing" })
    .returning({ id: bloodworkJobs.id });
  return row!.id;
}

export async function findBloodworkJob(id: string) {
  const [row] = await db.select().from(bloodworkJobs).where(eq(bloodworkJobs.id, id)).limit(1);
  return row;
}

export async function finishBloodworkJob(
  id: string,
  status: "success" | "failed",
  createRecord?: (tx: DbTransaction, job: { catId: string; requestedBy: string }) => Promise<string>,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [job] = await tx
      .update(bloodworkJobs)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(bloodworkJobs.id, id), eq(bloodworkJobs.status, "processing")))
      .returning({ catId: bloodworkJobs.catId, requestedBy: bloodworkJobs.requestedBy });
    if (!job) return false;
    if (createRecord) {
      const bloodworkRecordId = await createRecord(tx, job);
      await tx.update(bloodworkJobs).set({ bloodworkRecordId }).where(eq(bloodworkJobs.id, id));
    }
    return true;
  });
}

export async function findBloodworkRecordsByIds(catId: string, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(bloodworkRecords)
    .where(and(eq(bloodworkRecords.catId, catId), inArray(bloodworkRecords.id, ids)));
}

export async function createHealthAdvice(input: {
  requestedBy: string;
  advice: HealthAdviceContent;
  bloodworkRecordIds: string[];
}) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(healthAdvice)
      .values({ requestedBy: input.requestedBy, advice: input.advice })
      .returning();

    await tx.insert(healthAdviceBloodworkRecords).values(
      input.bloodworkRecordIds.map((bloodworkRecordId) => ({
        healthAdviceId: row.id,
        bloodworkRecordId,
      })),
    );

    return row;
  });
}

export async function listHealthAdviceForBloodworkRecord(bloodworkRecordId: string) {
  const rows = await db
    .select({ healthAdvice })
    .from(healthAdviceBloodworkRecords)
    .innerJoin(healthAdvice, eq(healthAdviceBloodworkRecords.healthAdviceId, healthAdvice.id))
    .where(eq(healthAdviceBloodworkRecords.bloodworkRecordId, bloodworkRecordId))
    .orderBy(desc(healthAdvice.createdAt));

  if (rows.length === 0) return [];

  const adviceIds = rows.map((row) => row.healthAdvice.id);
  const links = await db
    .select()
    .from(healthAdviceBloodworkRecords)
    .where(inArray(healthAdviceBloodworkRecords.healthAdviceId, adviceIds));

  const recordIdsByAdviceId = new Map<string, string[]>();
  for (const link of links) {
    const list = recordIdsByAdviceId.get(link.healthAdviceId) ?? [];
    list.push(link.bloodworkRecordId);
    recordIdsByAdviceId.set(link.healthAdviceId, list);
  }

  return rows.map((row) => ({
    ...row.healthAdvice,
    bloodworkRecordIds: recordIdsByAdviceId.get(row.healthAdvice.id) ?? [],
  }));
}

export async function createConversation(input: { catId: string; createdBy: string }) {
  const [row] = await db.insert(conversations).values(input).returning();
  return row!;
}

export async function listConversationsForCat(catId: string) {
  return db.select().from(conversations).where(eq(conversations.catId, catId)).orderBy(desc(conversations.createdAt));
}

export async function findConversationById(id: string) {
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id)).limit(1);
  return row;
}

export async function createMessage(input: { conversationId: string; role: MessageRole; content: string }) {
  return db.transaction(async (tx) => {
    const [conversation] = await tx
      .select({ id: conversations.id })
      .from(conversations)
      .where(eq(conversations.id, input.conversationId))
      .for("share");
    if (!conversation) return undefined;
    const [row] = await tx.insert(messages).values(input).returning();
    return row;
  });
}

export async function listMessagesForConversation(conversationId: string) {
  return db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));
}

export async function createDraftBloodworkRecord(
  tx: DbTransaction,
  catId: string,
  recordedBy: string,
  values: BloodworkValues,
): Promise<string> {
  const [row] = await tx
    .insert(bloodworkRecords)
    .values({ ...values, catId, recordedBy, recordedAt: new Date(), status: "draft" })
    .returning({ id: bloodworkRecords.id });
  return row!.id;
}

export async function reserveAiUsage(input: { playerId: string; feature: string; day: string; limit: number; expiresAt: Date }) {
  const { limit, ...values } = input;
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`${values.playerId}:${values.feature}`}))`);
    const used = await tx.$count(
      aiUsages,
      and(
        eq(aiUsages.playerId, values.playerId),
        eq(aiUsages.feature, values.feature),
        eq(aiUsages.day, values.day),
        or(isNull(aiUsages.expiresAt), gte(aiUsages.expiresAt, new Date())),
      ),
    );
    if (used >= limit) return undefined;
    const [row] = await tx.insert(aiUsages).values(values).returning({ id: aiUsages.id });
    return row!.id;
  });
}

export async function confirmAiUsage(id: string) {
  await db.update(aiUsages).set({ expiresAt: null }).where(eq(aiUsages.id, id));
}

export async function releaseAiUsage(id: string) {
  await db.delete(aiUsages).where(eq(aiUsages.id, id));
}

export async function createVisitRecord(input: typeof visitRecords.$inferInsert) {
  const [row] = await db.insert(visitRecords).values(input).returning();
  return row!;
}

export async function listVisitRecords(catId: string) {
  return db
    .select()
    .from(visitRecords)
    .where(eq(visitRecords.catId, catId))
    .orderBy(desc(visitRecords.visitDate), desc(visitRecords.createdAt));
}

export async function findVisitRecordById(id: string) {
  const [row] = await db.select().from(visitRecords).where(eq(visitRecords.id, id)).limit(1);
  return row;
}

export async function updateVisitRecord(id: string, values: Partial<typeof visitRecords.$inferInsert>) {
  const [row] = await db.update(visitRecords).set(values).where(eq(visitRecords.id, id)).returning();
  return row;
}

export async function deleteVisitRecord(id: string) {
  await db.delete(visitRecords).where(eq(visitRecords.id, id));
}

export async function listTimelineVisits(catId: string, fromDate: string, toDate: string) {
  return db
    .select({
      id: visitRecords.id,
      visitDate: visitRecords.visitDate,
      hospital: visitRecords.hospital,
      reason: visitRecords.reason,
    })
    .from(visitRecords)
    .where(and(eq(visitRecords.catId, catId), gte(visitRecords.visitDate, fromDate), lte(visitRecords.visitDate, toDate)))
    .orderBy(desc(visitRecords.createdAt));
}

export async function findLatestVisitDateBefore(catId: string, beforeDate: string) {
  const [row] = await db
    .select({ visitDate: visitRecords.visitDate })
    .from(visitRecords)
    .where(and(eq(visitRecords.catId, catId), lt(visitRecords.visitDate, beforeDate)))
    .orderBy(desc(visitRecords.visitDate))
    .limit(1);
  return row?.visitDate ?? null;
}
