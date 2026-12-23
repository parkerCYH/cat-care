import { eq, inArray, sql } from "drizzle-orm";
import { vi } from "vitest";
import { db } from "../../shared/db.js";
import { bloodworkRecords, bowelMovements, catPlayers, cats, conversations, fluidInjections, vomitRecords, weightRecords } from "./schema.js";

export async function listCatRows(catId: string) {
  return db.select().from(cats).where(eq(cats.id, catId));
}

export async function deleteCatsOfPlayers(playerIds: string[]) {
  if (!playerIds.length) return;
  const rows = await db.select().from(catPlayers).where(inArray(catPlayers.playerId, playerIds));
  const catIds = rows.map((row) => row.catId);
  if (catIds.length) await db.delete(cats).where(inArray(cats.id, catIds));
}

export type CatRecordKind = "bowel" | "weight" | "fluid" | "vomit" | "conversation" | "blood" | "chip";

export async function addOneCatRecord(kind: CatRecordKind, catId: string, playerId: string) {
  const now = new Date();
  if (kind === "bowel") await db.insert(bowelMovements).values({ catId, recordedBy: playerId, recordedAt: now });
  if (kind === "weight") await db.insert(weightRecords).values({ catId, measuredBy: playerId, measuredAt: now, weightGrams: 4000 });
  if (kind === "fluid") {
    await db
      .insert(fluidInjections)
      .values({ catId, injectedBy: playerId, injectedAt: now, site: "left_shoulder", volumeMl: 100, fluidType: "lrs" } as never);
  }
  if (kind === "vomit") await db.insert(vomitRecords).values({ catId, recordedBy: playerId, recordedAt: now, vomitType: "hairball" });
  if (kind === "conversation") await db.insert(conversations).values({ catId, createdBy: playerId });
  if (kind === "blood") {
    await db.insert(bloodworkRecords).values({ catId, recordedBy: playerId, recordedAt: now, status: "confirmed", glu: 90 });
  }
  if (kind === "chip") await db.update(cats).set({ chipPlayerId: playerId }).where(eq(cats.id, catId));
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
