import { findPlayerByEmail, findPlayerById } from "../auth/index.js";
import * as repo from "./repository.js";

export async function createCat(
  playerId: string,
  input: { name: string; birthdate?: string; notes?: string },
) {
  return repo.createCat({ ...input, creatorPlayerId: playerId });
}

export async function isCatMember(catId: string, playerId: string): Promise<boolean> {
  return repo.isCatMember(catId, playerId);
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
  input: { name?: string; birthdate?: string; notes?: string },
) {
  return repo.updateCat(catId, input);
}

export async function archiveCat(catId: string) {
  return repo.archiveCat(catId);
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

