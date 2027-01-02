import { findPlayerByEmail, findPlayerById } from "../auth/index.js";
import * as repo from "./repository.js";
import { z } from "@hono/zod-openapi";
import type { BloodworkValues, FluidSite, FluidType, Method, Food, StoolType, VomitType } from "./schema.js";

function taipeiDayStart(date: string) {
  return new Date(`${date}T00:00:00.000+08:00`);
}

function taipeiDayEnd(date: string) {
  return new Date(`${date}T23:59:59.999+08:00`);
}

function taipeiDateRange(range?: { from?: string; to?: string }) {
  return {
    from: range?.from ? taipeiDayStart(range.from) : undefined,
    to: range?.to ? taipeiDayEnd(range.to) : undefined,
  };
}

export async function createCat(
  playerId: string,
  input: { name: string; birthdate?: string; notes?: string },
) {
  return repo.createCat({ ...input, creatorPlayerId: playerId });
}

export async function isCatMember(catId: string, playerId: string): Promise<boolean> {
  return z.string().uuid().safeParse(catId).success && (await repo.isCatMember(catId, playerId));
}

export async function listCatsForPlayer(playerId: string) {
  return repo.listCatsForPlayer(playerId);
}

export async function getCatForPlayer(catId: string, playerId: string) {
  if (!(await repo.isCatMember(catId, playerId))) return undefined;
  return repo.findActiveCatById(catId);
}

export async function updateCat(
  catId: string,
  input: { name?: string; birthdate?: string | null; notes?: string | null },
) {
  return repo.updateCat(catId, input);
}

export type ArchiveResult =
  | { kind: "ok"; cat: Awaited<ReturnType<typeof repo.archiveCat>> }
  | { kind: "conflict"; reason: "has_other_caregivers" };

export async function archiveCat(catId: string): Promise<ArchiveResult> {
  if ((await repo.countCatPlayers(catId)) > 1) return { kind: "conflict", reason: "has_other_caregivers" };

  return { kind: "ok", cat: await repo.archiveCat(catId) };
}

export type InviteResult =
  | { kind: "ok"; player: NonNullable<Awaited<ReturnType<typeof findPlayerByEmail>>> }
  | { kind: "player_not_found" };

export async function invitePlayer(catId: string, email: string): Promise<InviteResult> {
  const player = await findPlayerByEmail(email);
  if (!player) return { kind: "player_not_found" };

  await repo.addCatPlayer(catId, player.id);
  return { kind: "ok", player };
}

export type LeaveResult =
  | { kind: "ok" }
  | { kind: "not_found" }
  | { kind: "conflict"; reason: "chip_holder" | "would_orphan" };

export async function leaveCat(catId: string, playerId: string): Promise<LeaveResult> {
  if (!(await repo.isCatMember(catId, playerId))) return { kind: "not_found" };

  const cat = await repo.findCatById(catId);
  if (cat?.chipPlayerId === playerId) return { kind: "conflict", reason: "chip_holder" };

  if (!cat?.chipPlayerId) {
    const memberCount = await repo.countCatPlayers(catId);
    if (memberCount <= 1) return { kind: "conflict", reason: "would_orphan" };
  }

  await repo.removeCatPlayer(catId, playerId);
  return { kind: "ok" };
}

export type ChipTransferResult =
  | { kind: "ok"; cat: NonNullable<Awaited<ReturnType<typeof repo.setChipPlayer>>> }
  | { kind: "player_not_found" }
  | { kind: "not_a_member" };

export async function setChipPlayer(catId: string, email: string): Promise<ChipTransferResult> {
  const player = await findPlayerByEmail(email);
  if (!player) return { kind: "player_not_found" };

  if (!(await repo.isCatMember(catId, player.id))) return { kind: "not_a_member" };

  const cat = await repo.setChipPlayer(catId, player.id);
  return { kind: "ok", cat };
}

export async function listCatPlayers(catId: string) {
  const playerIds = await repo.listCatPlayerIds(catId);
  const profiles = await Promise.all(playerIds.map((playerId) => findPlayerById(playerId)));
  return profiles.filter((profile): profile is NonNullable<typeof profile> => Boolean(profile));
}


export async function recordBowelMovement(
  catId: string,
  playerId: string,
  input: { recordedAt?: string; stoolType?: StoolType; isAbnormal?: boolean; notes?: string },
) {
  return repo.createBowelMovement({
    catId,
    recordedBy: playerId,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
    stoolType: input.stoolType,
    isAbnormal: input.isAbnormal,
    notes: input.notes,
  });
}

export async function listBowelMovements(catId: string, range?: { from?: string; to?: string }) {
  return repo.listBowelMovements(catId, taipeiDateRange(range));
}

export type EditResult<T> =
  | { kind: "ok"; record: T }
  | { kind: "not_found" }
  | { kind: "forbidden" };

export async function updateBowelMovement(
  catId: string,
  recordId: string,
  playerId: string,
  input: { recordedAt?: string; stoolType?: StoolType; isAbnormal?: boolean; notes?: string },
): Promise<EditResult<Awaited<ReturnType<typeof repo.updateBowelMovement>>>> {
  const record = await repo.findBowelMovementById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  const updated = await repo.updateBowelMovement(recordId, {
    ...(input.recordedAt !== undefined ? { recordedAt: new Date(input.recordedAt) } : {}),
    ...(input.stoolType !== undefined ? { stoolType: input.stoolType } : {}),
    ...(input.isAbnormal !== undefined ? { isAbnormal: input.isAbnormal } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  return { kind: "ok", record: updated };
}

export type DeleteResult = { kind: "ok" } | { kind: "not_found" } | { kind: "forbidden" };

export async function deleteBowelMovement(
  catId: string,
  recordId: string,
  playerId: string,
): Promise<DeleteResult> {
  const record = await repo.findBowelMovementById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  await repo.deleteBowelMovement(recordId);
  return { kind: "ok" };
}

export type FeedingInput = {
  recordedAt?: string;
  food?: Food;
  foodOther?: string;
  grams?: number;
  portions?: number;
  notes?: string;
};

function resolveFeeding(input: { food?: Food; foodOther?: string | null; grams?: number | null; portions?: number | null }) {
  const { food } = input;
  if (!food) return { ok: false as const, message: "food is required" };
  const foodOther = food === "other" ? input.foodOther?.trim() || null : null;
  if (food === "other" && !foodOther) return { ok: false as const, message: "foodOther is required" };
  const grams = food === "dry" ? (input.grams ?? null) : null;
  const portions = food === "dry" ? null : (input.portions ?? null);
  if (food === "dry" && grams === null) return { ok: false as const, message: "grams is required" };
  if (food !== "dry" && portions === null) return { ok: false as const, message: "portions is required" };
  return { ok: true as const, values: { food, foodOther, grams, portions } };
}

export async function recordFeeding(catId: string, playerId: string, input: FeedingInput) {
  const resolved = resolveFeeding(input);
  if (!resolved.ok) return { kind: "invalid" as const, message: resolved.message };
  const record = await repo.createFeedingRecord({
    ...resolved.values,
    catId,
    recordedBy: playerId,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
    notes: input.notes,
  });
  return { kind: "ok" as const, record };
}

export async function listFeedingRecords(catId: string, range?: { from?: string; to?: string }) {
  return repo.listFeedingRecords(catId, taipeiDateRange(range));
}

export async function findFeedingRecord(recordId: string) {
  return repo.findFeedingRecordById(recordId);
}

export async function updateFeedingRecord(catId: string, recordId: string, playerId: string, input: FeedingInput) {
  const record = await repo.findFeedingRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" as const };
  if (record.recordedBy !== playerId) return { kind: "forbidden" as const };
  const resolved = resolveFeeding({ ...record, ...input });
  if (!resolved.ok) return { kind: "invalid" as const, message: resolved.message };
  const updated = await repo.updateFeedingRecord(recordId, {
    ...resolved.values,
    ...(input.recordedAt !== undefined ? { recordedAt: new Date(input.recordedAt) } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  return { kind: "ok" as const, record: updated };
}

export async function deleteFeedingRecord(catId: string, recordId: string, playerId: string): Promise<DeleteResult> {
  const record = await repo.findFeedingRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };
  await repo.deleteFeedingRecord(recordId);
  return { kind: "ok" };
}

export async function recordWeight(
  catId: string,
  playerId: string,
  input: { measuredAt?: string; weightGrams: number; method?: Method; notes?: string },
) {
  return repo.createWeightRecord({
    catId,
    measuredBy: playerId,
    measuredAt: input.measuredAt ? new Date(input.measuredAt) : new Date(),
    weightGrams: input.weightGrams,
    method: input.method,
    notes: input.notes,
  });
}

export async function listWeightRecords(catId: string, range?: { from?: string; to?: string }) {
  return repo.listWeightRecords(catId, taipeiDateRange(range));
}

export async function updateWeightRecord(
  catId: string,
  recordId: string,
  playerId: string,
  input: { measuredAt?: string; weightGrams?: number; method?: Method; notes?: string | null },
): Promise<EditResult<Awaited<ReturnType<typeof repo.updateWeightRecord>>>> {
  const record = await repo.findWeightRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.measuredBy !== playerId) return { kind: "forbidden" };

  const updated = await repo.updateWeightRecord(recordId, {
    ...(input.measuredAt !== undefined ? { measuredAt: new Date(input.measuredAt) } : {}),
    ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
    ...(input.method !== undefined ? { method: input.method } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  return { kind: "ok", record: updated };
}

export async function deleteWeightRecord(
  catId: string,
  recordId: string,
  playerId: string,
): Promise<DeleteResult> {
  const record = await repo.findWeightRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.measuredBy !== playerId) return { kind: "forbidden" };

  await repo.deleteWeightRecord(recordId);
  return { kind: "ok" };
}

export async function recordFluidInjection(
  catId: string,
  playerId: string,
  input: {
    injectedAt?: string;
    site: FluidSite;
    siteOther?: string;
    volumeMl: number;
    fluidType: FluidType;
    fluidTypeOther?: string;
    notes?: string;
  },
) {
  return repo.createFluidInjection({
    catId,
    injectedBy: playerId,
    injectedAt: input.injectedAt ? new Date(input.injectedAt) : new Date(),
    site: input.site,
    siteOther: input.siteOther,
    volumeMl: input.volumeMl,
    fluidType: input.fluidType,
    fluidTypeOther: input.fluidTypeOther,
    notes: input.notes,
  });
}

export async function listFluidInjections(catId: string, range?: { from?: string; to?: string }) {
  return repo.listFluidInjections(catId, taipeiDateRange(range));
}

type OtherFieldResolution =
  | { kind: "ok"; patch?: string | null }
  | { kind: "invalid"; message: string };

function resolveOtherField(args: {
  enumChanging: boolean;
  isOther: boolean;
  inputOther: string | undefined;
  existingOther: string | null;
  fieldLabel: string;
}): OtherFieldResolution {
  const { enumChanging, isOther, inputOther, existingOther, fieldLabel } = args;

  if (isOther) {
    const effectiveOther = inputOther ?? existingOther ?? undefined;
    if (!effectiveOther) {
      return { kind: "invalid", message: `${fieldLabel} is required when the value is 'other'` };
    }
    return { kind: "ok", patch: inputOther };
  }

  if (inputOther !== undefined) {
    return { kind: "invalid", message: `${fieldLabel} must not be set unless the value is 'other'` };
  }

  if (enumChanging && existingOther !== null) {
    return { kind: "ok", patch: null };
  }

  return { kind: "ok" };
}

export type UpdateFluidInjectionResult =
  | { kind: "ok"; record: NonNullable<Awaited<ReturnType<typeof repo.updateFluidInjection>>> }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "invalid"; message: string };

export async function updateFluidInjection(
  catId: string,
  recordId: string,
  playerId: string,
  input: {
    injectedAt?: string;
    site?: FluidSite;
    siteOther?: string;
    volumeMl?: number;
    fluidType?: FluidType;
    fluidTypeOther?: string;
    notes?: string | null;
  },
): Promise<UpdateFluidInjectionResult> {
  const record = await repo.findFluidInjectionById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.injectedBy !== playerId) return { kind: "forbidden" };

  const siteResolution = resolveOtherField({
    enumChanging: input.site !== undefined,
    isOther: (input.site ?? record.site) === "other",
    inputOther: input.siteOther,
    existingOther: record.siteOther,
    fieldLabel: "siteOther",
  });
  if (siteResolution.kind === "invalid") return siteResolution;

  const fluidTypeResolution = resolveOtherField({
    enumChanging: input.fluidType !== undefined,
    isOther: (input.fluidType ?? record.fluidType) === "other",
    inputOther: input.fluidTypeOther,
    existingOther: record.fluidTypeOther,
    fieldLabel: "fluidTypeOther",
  });
  if (fluidTypeResolution.kind === "invalid") return fluidTypeResolution;

  const updated = await repo.updateFluidInjection(recordId, {
    ...(input.injectedAt !== undefined ? { injectedAt: new Date(input.injectedAt) } : {}),
    ...(input.site !== undefined ? { site: input.site } : {}),
    ...(siteResolution.patch !== undefined ? { siteOther: siteResolution.patch } : {}),
    ...(input.volumeMl !== undefined ? { volumeMl: input.volumeMl } : {}),
    ...(input.fluidType !== undefined ? { fluidType: input.fluidType } : {}),
    ...(fluidTypeResolution.patch !== undefined ? { fluidTypeOther: fluidTypeResolution.patch } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });
  return { kind: "ok", record: updated };
}

export async function deleteFluidInjection(
  catId: string,
  recordId: string,
  playerId: string,
): Promise<DeleteResult> {
  const record = await repo.findFluidInjectionById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.injectedBy !== playerId) return { kind: "forbidden" };

  await repo.deleteFluidInjection(recordId);
  return { kind: "ok" };
}

export async function recordVomit(
  catId: string,
  playerId: string,
  input: { recordedAt?: string; vomitType: VomitType; vomitTypeOther?: string; notes?: string },
) {
  return repo.createVomitRecord({
    ...input,
    catId,
    recordedBy: playerId,
    recordedAt: input.recordedAt ? new Date(input.recordedAt) : new Date(),
  });
}

export async function listVomitRecords(catId: string, range?: { from?: string; to?: string }) {
  return repo.listVomitRecords(catId, taipeiDateRange(range));
}

export type UpdateVomitRecordResult =
  | { kind: "ok"; record: Awaited<ReturnType<typeof repo.updateVomitRecord>> }
  | { kind: "not_found" }
  | { kind: "forbidden" }
  | { kind: "invalid"; message: string };

export async function updateVomitRecord(
  catId: string,
  recordId: string,
  playerId: string,
  input: { recordedAt?: string; vomitType?: VomitType; vomitTypeOther?: string; notes?: string },
): Promise<UpdateVomitRecordResult> {
  const record = await repo.findVomitRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  const vomitTypeResolution = resolveOtherField({
    enumChanging: input.vomitType !== undefined,
    isOther: (input.vomitType ?? record.vomitType) === "other",
    inputOther: input.vomitTypeOther,
    existingOther: record.vomitTypeOther,
    fieldLabel: "vomitTypeOther",
  });
  if (vomitTypeResolution.kind === "invalid") return vomitTypeResolution;

  const patch = {
    ...(input.recordedAt !== undefined ? { recordedAt: new Date(input.recordedAt) } : {}),
    ...(input.vomitType !== undefined ? { vomitType: input.vomitType } : {}),
    ...(vomitTypeResolution.patch !== undefined ? { vomitTypeOther: vomitTypeResolution.patch } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  };
  if (Object.keys(patch).length === 0) return { kind: "ok", record };
  return { kind: "ok", record: await repo.updateVomitRecord(recordId, patch) };
}

export async function deleteVomitRecord(
  catId: string,
  recordId: string,
  playerId: string,
): Promise<DeleteResult> {
  const record = await repo.findVomitRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  await repo.deleteVomitRecord(recordId);
  return { kind: "ok" };
}

export async function recordBloodworkRecord(
  catId: string,
  playerId: string,
  input: { recordedAt?: string } & BloodworkValues,
) {
  const { recordedAt, ...values } = input;
  return repo.createBloodworkRecord({
    catId,
    recordedBy: playerId,
    recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
    status: "confirmed",
    ...values,
  });
}

export async function listBloodworkRecords(catId: string, range?: { from?: string; to?: string }) {
  return repo.listBloodworkRecords(catId, taipeiDateRange(range));
}

export type UpdateBloodworkRecordResult = EditResult<
  NonNullable<Awaited<ReturnType<typeof repo.updateBloodworkRecord>>>
>;

export async function updateBloodworkRecord(
  catId: string,
  recordId: string,
  playerId: string,
  input: { recordedAt?: string; status?: "confirmed" } & BloodworkValues,
): Promise<UpdateBloodworkRecordResult> {
  const record = await repo.findBloodworkRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  const { recordedAt, status, ...values } = input;
  const updated = await repo.updateBloodworkRecord(recordId, {
    ...(recordedAt !== undefined ? { recordedAt: new Date(recordedAt) } : {}),
    ...(status !== undefined ? { status } : {}),
    ...values,
  });
  return { kind: "ok", record: updated };
}

export async function deleteBloodworkRecord(
  catId: string,
  recordId: string,
  playerId: string,
): Promise<DeleteResult> {
  const record = await repo.findBloodworkRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  if (record.recordedBy !== playerId) return { kind: "forbidden" };

  await repo.deleteBloodworkRecord(recordId);
  return { kind: "ok" };
}

const visitTime = (visitDate: string) => new Date(`${visitDate}T12:00:00+08:00`);

export interface VisitRecordInput {
  visitDate: string;
  hospital?: string | null;
  reason?: string | null;
  vetAdvice?: string | null;
  medication?: string | null;
  nextVisitDate?: string | null;
  bloodworkRecordId?: string | null;
}

async function isLinkableBloodwork(catId: string, bloodworkRecordId: string | null | undefined) {
  if (!bloodworkRecordId) return true;
  const bloodwork = await repo.findBloodworkRecordById(bloodworkRecordId);
  return bloodwork?.catId === catId && bloodwork.status === "confirmed";
}

async function withRecorderNames<T extends { recordedBy: string }>(records: T[]) {
  const recorderIds = [...new Set(records.map((record) => record.recordedBy))];
  const names = new Map(
    await Promise.all(recorderIds.map(async (id) => [id, (await findPlayerById(id))?.name ?? null] as const)),
  );
  return records.map((record) => ({ ...record, recordedByName: names.get(record.recordedBy) ?? null }));
}

async function withRecorderName<T extends { recordedBy: string }>(record: T) {
  const [named] = await withRecorderNames([record]);
  return named!;
}

const isNextVisitTooEarly = (visitDate: string, nextVisitDate?: string | null) =>
  Boolean(nextVisitDate) && nextVisitDate! < visitDate;

export async function listVisitRecords(catId: string) {
  const records = await repo.listVisitRecords(catId);
  return withRecorderNames(records);
}

export async function recordVisit(catId: string, playerId: string, input: VisitRecordInput) {
  if (isNextVisitTooEarly(input.visitDate, input.nextVisitDate)) return { kind: "next_visit_too_early" as const };
  if (!(await isLinkableBloodwork(catId, input.bloodworkRecordId))) return { kind: "bloodwork_not_linkable" as const };
  const record = await repo.createVisitRecord({ ...input, catId, recordedBy: playerId });
  return { kind: "ok" as const, record: await withRecorderName(record) };
}

export async function updateVisitRecord(catId: string, recordId: string, input: Partial<VisitRecordInput>) {
  const record = await repo.findVisitRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" as const };
  const merged = { ...record, ...input };
  if (isNextVisitTooEarly(merged.visitDate, merged.nextVisitDate)) return { kind: "next_visit_too_early" as const };
  if (!(await isLinkableBloodwork(catId, input.bloodworkRecordId))) return { kind: "bloodwork_not_linkable" as const };
  const updated = Object.keys(input).length > 0 ? await repo.updateVisitRecord(recordId, input) : record;
  if (!updated) return { kind: "not_found" as const };
  return { kind: "ok" as const, record: await withRecorderName(updated) };
}

export async function deleteVisitRecord(catId: string, recordId: string): Promise<DeleteResult> {
  const record = await repo.findVisitRecordById(recordId);
  if (!record || record.catId !== catId) return { kind: "not_found" };
  await repo.deleteVisitRecord(recordId);
  return { kind: "ok" };
}

export async function getTimeline(catId: string, range: { from: string; to: string }) {
  const from = taipeiDayStart(range.from);
  const to = taipeiDayEnd(range.to);
  const [[bowel, vomit, fluid, weight, bloodwork, feeding], previousRecordTime, visits, previousVisitDate] = await Promise.all([
    repo.listTimelineRecords(catId, from, to),
    repo.findLatestRecordTimeBefore(catId, from),
    repo.listTimelineVisits(catId, range.from, range.to),
    repo.findLatestVisitDateBefore(catId, range.from),
  ]);
  const previousTimes = [previousRecordTime, previousVisitDate ? visitTime(previousVisitDate) : null]
    .filter((time): time is Date => time !== null)
    .map((time) => time.getTime());
  const previousTime = previousTimes.length > 0 ? new Date(Math.max(...previousTimes)) : null;

  const items = [
    ...bowel.map((row) => ({ ...row, type: "bowel" as const })),
    ...feeding.map((row) => ({ ...row, type: "feeding" as const })),
    ...vomit.map((row) => ({ ...row, type: "vomit" as const })),
    ...fluid.map((row) => ({ ...row, type: "fluid" as const })),
    ...weight.map((row) => ({ ...row, type: "weight" as const })),
    ...bloodwork.map((row) => ({ ...row, type: "bloodwork" as const })),
    ...visits.map(({ visitDate, ...row }) => ({ ...row, occurredAt: visitTime(visitDate), type: "visit" as const })),
  ]
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
    .map((item) => ({ ...item, occurredAt: item.occurredAt.toISOString() }));

  return { items, previousTime };
}
