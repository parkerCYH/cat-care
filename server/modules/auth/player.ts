import { eq } from "drizzle-orm";
import { db } from "../../shared/db.js";
import { accounts, players } from "./schema.js";

export const PROVIDER_ID = "parker";

export interface Profile {
  sub: string;
  email: string;
  name: string;
  picture?: string | null;
}

export async function upsertPlayer(profile: Profile) {
  const fields = {
    email: profile.email.toLowerCase(),
    name: profile.name,
    image: profile.picture ?? null,
    updatedAt: new Date(),
  };
  await db
    .insert(players)
    .values({ id: profile.sub, ...fields })
    .onConflictDoUpdate({ target: players.id, set: fields });
}

export async function upsertPlayerWithAccount(profile: Profile) {
  await upsertPlayer(profile);
  await db
    .insert(accounts)
    .values({
      id: `${PROVIDER_ID}:${profile.sub}`,
      accountId: profile.sub,
      providerId: PROVIDER_ID,
      userId: profile.sub,
    })
    .onConflictDoNothing();
}

const publicPlayer = { id: players.id, email: players.email, name: players.name };

export async function findPlayerById(id: string) {
  const [player] = await db.select(publicPlayer).from(players).where(eq(players.id, id));
  return player;
}

export async function findPlayerByEmail(email: string) {
  const [player] = await db.select(publicPlayer).from(players).where(eq(players.email, email.toLowerCase()));
  return player;
}
