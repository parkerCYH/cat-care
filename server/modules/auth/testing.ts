import { eq } from "drizzle-orm";
import { db } from "../../shared/db.js";
import { accounts, players, sessions } from "./schema.js";

export { upsertPlayer } from "./player.js";

export async function setSessionExpiry(userId: string, expiresAt: Date) {
  await db.update(sessions).set({ expiresAt }).where(eq(sessions.userId, userId));
}

export async function findSessionExpiry(userId: string) {
  const [row] = await db.select().from(sessions).where(eq(sessions.userId, userId));
  return row!.expiresAt;
}

export async function findAccountTokens(userId: string) {
  return db
    .select({ accessToken: accounts.accessToken, refreshToken: accounts.refreshToken, idToken: accounts.idToken })
    .from(accounts)
    .where(eq(accounts.userId, userId));
}

export async function findPlayerRows(id: string) {
  return db.select().from(players).where(eq(players.id, id));
}

export async function findPlayerRowsByEmail(email: string) {
  return db.select({ id: players.id, name: players.name }).from(players).where(eq(players.email, email));
}

export async function turnIntoMigratedPlayer(id: string, email: string) {
  await db.delete(accounts).where(eq(accounts.userId, id));
  await db.delete(sessions).where(eq(sessions.userId, id));
  await db.update(players).set({ email, name: "Migrated" }).where(eq(players.id, id));
}

export async function deletePlayerRows(id: string) {
  await db.delete(players).where(eq(players.id, id));
}
