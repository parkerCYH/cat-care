import { eq, inArray, sql } from "drizzle-orm";
import { vi } from "vitest";
import { db } from "../../shared/db.js";
import { bloodworkRecords, catPlayers, cats, healthAdvice, vomitRecords, aiUsages } from "./schema.js";

export async function listCatRows(catId: string) {
  return db.select().from(cats).where(eq(cats.id, catId));
}

export async function deleteCatsOfPlayers(playerIds: string[]) {
  if (!playerIds.length) return;
  await db.delete(healthAdvice).where(inArray(healthAdvice.requestedBy, playerIds));
  const rows = await db.select().from(catPlayers).where(inArray(catPlayers.playerId, playerIds));
  const catIds = rows.map((row) => row.catId);
  if (catIds.length) await db.delete(cats).where(inArray(cats.id, catIds));
}

export async function addVomitRecord(catId: string, playerId: string) {
  await db.insert(vomitRecords).values({ catId, recordedBy: playerId, recordedAt: new Date(), vomitType: "hairball" });
}

export async function listVomitRows(catId: string) {
  return db.select().from(vomitRecords).where(eq(vomitRecords.catId, catId));
}

export async function addCatMember(catId: string, playerId: string) {
  await db.insert(catPlayers).values({ catId, playerId });
}

export async function countDatabaseQueries(run: () => Promise<unknown>): Promise<number> {
  const spy = vi.spyOn(db.$client, "query");
  try {
    await run();
    return spy.mock.calls.length;
  } finally {
    spy.mockRestore();
  }
}

export async function listCatCareIndexes(): Promise<{ indexname: string; indexdef: string }[]> {
  const result = await db.execute(
    sql`select indexname, indexdef from pg_indexes where schemaname = 'cat_care' order by indexname`,
  );
  return result.rows as { indexname: string; indexdef: string }[];
}

export async function createDraftBloodworkRecord(catId: string, playerId: string, input: { recordedAt?: string; glu?: number }) {
  const { recordedAt, ...values } = input;
  const [row] = await db
    .insert(bloodworkRecords)
    .values({ catId, recordedBy: playerId, recordedAt: recordedAt ? new Date(recordedAt) : new Date(), status: "draft", ...values })
    .returning();
  return row!;
}

export async function countAiUsage(playerId: string) {
  const rows = await db.select().from(aiUsages).where(eq(aiUsages.playerId, playerId));
  return rows.length;
}
