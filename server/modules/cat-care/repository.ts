import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../shared/db.js";
import { catPlayers, cats } from "./schema.js";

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
  patch: { name?: string; birthdate?: string; notes?: string },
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

