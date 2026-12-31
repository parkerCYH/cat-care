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

  async function prepare<T>(run: () => Promise<T>) {
    let result: T;
    try {
      result = await run();
    } catch (error) {
      await repo.releaseAiUsage(id!);
      throw error;
    }
    if (result === undefined) await repo.releaseAiUsage(id!);
    return result;
  }

  async function settle<T>(run: () => Promise<T>) {
    const result = await prepare(run);
    await repo.confirmAiUsage(id!);
    return result;
  }

  return { prepare, settle };
}

export type AiUsage = Awaited<ReturnType<typeof reserveAiUsage>>;
