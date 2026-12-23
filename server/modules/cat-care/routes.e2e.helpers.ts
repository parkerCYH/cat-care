import app from "../../app.js";
import { env } from "../../shared/env.js";
import { deletePlayerRows, findPlayerRows } from "../auth/testing.js";
import { deleteCatsOfPlayers } from "./testing.js";

const playerIds = new Set<string>();

export interface CatResponse {
  id: string;
  name: string;
  birthdate?: string | null;
  notes?: string | null;
  createdAt: string;
  chipPlayerId?: string | null;
}

export async function newCatCarePlayer() {
  env.TEST_ACCOUNTS_ENABLED = "true";
  const res = await app.request("/api/v1/cat-care/auth/test-accounts", { method: "POST" });
  const { id } = (await res.json()) as { id: string };
  playerIds.add(id);
  const cookie = res.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const [player] = await findPlayerRows(id);
  return { cookie, playerId: id, profile: { email: player!.email, name: player!.name } };
}

export async function cleanupCatCarePlayers() {
  const ids = [...playerIds];
  playerIds.clear();
  await deleteCatsOfPlayers(ids);
  for (const id of ids) await deletePlayerRows(id);
}
