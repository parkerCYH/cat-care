import { eq, inArray } from "drizzle-orm";
import { db } from "../../shared/db.js";
import { catPlayers, cats } from "./schema.js";

export async function listCatRows(catId: string) {
  return db.select().from(cats).where(eq(cats.id, catId));
}

export async function deleteCatsOfPlayers(playerIds: string[]) {
  if (!playerIds.length) return;
  const rows = await db.select().from(catPlayers).where(inArray(catPlayers.playerId, playerIds));
  const catIds = rows.map((row) => row.catId);
  if (catIds.length) await db.delete(cats).where(inArray(cats.id, catIds));
}
