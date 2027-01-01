import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { readPlayerId } from "../auth/index.js";
import * as service from "./service.js";

export const errorResponseSchema = z.object({
  error: z.string(),
});

export const jsonResponse = <T extends z.ZodTypeAny>(description: string, schema: T) => ({
  description,
  content: { "application/json": { schema } },
});

export const errorResponse = (description: string) => jsonResponse(description, errorResponseSchema);

export const invalidAccessTokenResponse = errorResponse("Missing or invalid access token");
export const catNotFoundResponse = errorResponse("Cat not found or caller is not a member");
export const recordNotFoundResponse = errorResponse("Record not found for this cat, or caller is not a member");
export const notRecorderResponse = errorResponse("Player is not the original recorder");
export const invalidSessionResponse = errorResponse("Missing or invalid session");

export const catIdParamSchema = z.object({ catId: z.string().uuid() });

export const taipeiDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

export const recordTimeSchema = z.string().datetime().refine(
  (value) => Date.parse(value) <= Date.now() + CLOCK_SKEW_TOLERANCE_MS,
  { message: "record time must not be later than now" },
);

export const stoolTypeSchema = z.enum(["normal", "hard", "soft", "watery", "bloody", "mucous"]);
export const methodSchema = z.enum(["catScale", "holdAndSubtract", "other"]);

export const fluidSiteSchema = z.enum(["left", "right", "nape", "other"]);

export const vomitTypeSchema = z.enum(["hairball", "food", "liquid", "bile", "bloody", "other"]);

export const bloodworkStatusSchema = z.enum(["draft", "confirmed"]);

export const catRecordParamSchema = z.object({ catId: z.string().uuid(), id: z.string().uuid() });
export const historyQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

export async function authorizeMember(c: Context, catId: string) {
  const playerId = await readPlayerId(c);
  if (!playerId) return { ok: false as const, status: 401 as const, error: "unauthorized" };
  if (!(await service.isCatMember(catId, playerId))) return { ok: false as const, status: 404 as const, error: "not_found" };
  return { ok: true as const, playerId };
}

export async function authorizeActiveCatMember(c: Context, catId: string) {
  const playerId = await readPlayerId(c);
  if (!playerId) return { ok: false as const, status: 401 as const, error: "unauthorized" };
  if (!(await service.getCatForPlayer(catId, playerId))) return { ok: false as const, status: 404 as const, error: "not_found" };
  return { ok: true as const, playerId };
}
