import * as repo from "./repository.js";
import { taipeiDateFormat } from "./route-shared.js";

const DAILY_LIMITS = { bloodwork_recognition: 3, health_advice: 5, chat: 30 };
const PENDING_EXPIRES_MS = 330_000;

export type AiFeature = keyof typeof DAILY_LIMITS;

export class AiDailyLimitReached extends Error {}

export async function reserveAiUsage(playerId: string, feature: AiFeature) {
  const id = await repo.reserveAiUsage({
    playerId,
    feature,
    day: taipeiDateFormat.format(new Date()),
    limit: DAILY_LIMITS[feature],
    expiresAt: new Date(Date.now() + PENDING_EXPIRES_MS),
  });
  if (!id) throw new AiDailyLimitReached();
  return { confirm: () => repo.confirmAiUsage(id), release: () => repo.releaseAiUsage(id) };
}

export async function chargeOnSuccess<T>(playerId: string, feature: AiFeature, run: () => Promise<T>) {
  const usage = await reserveAiUsage(playerId, feature);
  try {
    const result = await run();
    await usage.confirm();
    return result;
  } catch (error) {
    await usage.release();
    throw error;
  }
}
