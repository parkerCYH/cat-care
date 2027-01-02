import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  catIdParamSchema,
  recordTimeSchema,
  foodSchema,
  catRecordParamSchema,
  historyQuerySchema,
  authorizeMember,
  errorResponse,
  invalidAccessTokenResponse,
  catNotFoundResponse,
  recordNotFoundResponse,
  notRecorderResponse,
} from "./route-shared.js";
import * as service from "./service.js";
import { SHORT_TEXT_MAX_LENGTH, TEXT_MAX_LENGTH } from "../../shared/text-limit.js";
import { GRAMS_MAX, PORTION_STEP, PORTIONS_MAX } from "../../shared/feeding-limit.js";

const feedingRecordSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  recordedBy: z.string().uuid(),
  recordedAt: z.string(),
  food: foodSchema,
  foodOther: z.string().nullable(),
  grams: z.number().nullable(),
  portions: z.number().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
});

const feedingBodySchema = z.object({
  recordedAt: recordTimeSchema.optional(),
  food: foodSchema.optional(),
  foodOther: z.string().max(SHORT_TEXT_MAX_LENGTH).optional(),
  grams: z.number().positive().max(GRAMS_MAX).optional(),
  portions: z.number().min(PORTION_STEP).max(PORTIONS_MAX).multipleOf(PORTION_STEP).optional(),
  notes: z.string().max(TEXT_MAX_LENGTH).optional(),
});

const feedingBody = { content: { "application/json": { schema: feedingBodySchema } } };
const feedingContent = { "application/json": { schema: feedingRecordSchema } };
const invalidFeedingResponse = errorResponse("Food or amount is missing or invalid");
const feedingIdParamSchema = z.object({ id: z.string().uuid() });

export const feedingRecordRoutes = new OpenAPIHono();

const createFeedingRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/feeding-records",
  tags: ["cat-care"],
  summary: "Record a feeding for a cat",
  request: { params: catIdParamSchema, body: feedingBody },
  responses: {
    201: { description: "Recorded", content: feedingContent },
    400: invalidFeedingResponse,
    401: invalidAccessTokenResponse,
    404: catNotFoundResponse,
  },
});

feedingRecordRoutes.openapi(createFeedingRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.recordFeeding(catId, auth.playerId, c.req.valid("json"));
  if (result.kind === "invalid") return c.json({ error: result.message }, 400);
  return c.json(result.record, 201);
});

const listFeedingRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/feeding-records",
  tags: ["cat-care"],
  summary: "List feeding history for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: { description: "History", content: { "application/json": { schema: z.array(feedingRecordSchema) } } },
    401: invalidAccessTokenResponse,
    404: catNotFoundResponse,
  },
});

feedingRecordRoutes.openapi(listFeedingRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  return c.json(await service.listFeedingRecords(catId, c.req.valid("query")), 200);
});

const getFeedingRoute = createRoute({
  method: "get",
  path: "/feeding-records/{id}",
  tags: ["cat-care"],
  summary: "Read one feeding record",
  request: { params: feedingIdParamSchema },
  responses: {
    200: { description: "Record", content: feedingContent },
    401: invalidAccessTokenResponse,
    404: recordNotFoundResponse,
  },
});

feedingRecordRoutes.openapi(getFeedingRoute, async (c) => {
  const record = await service.findFeedingRecord(c.req.valid("param").id);
  if (!record) return c.json({ error: "not_found" }, 404);
  const auth = await authorizeMember(c, record.catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  return c.json(record, 200);
});

const updateFeedingRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/feeding-records/{id}",
  tags: ["cat-care"],
  summary: "Edit a feeding record (only the recording Player may edit)",
  request: { params: catRecordParamSchema, body: feedingBody },
  responses: {
    200: { description: "Updated", content: feedingContent },
    400: invalidFeedingResponse,
    401: invalidAccessTokenResponse,
    403: notRecorderResponse,
    404: recordNotFoundResponse,
  },
});

feedingRecordRoutes.openapi(updateFeedingRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.updateFeedingRecord(catId, id, auth.playerId, c.req.valid("json"));
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  if (result.kind === "invalid") return c.json({ error: result.message }, 400);
  return c.json(result.record, 200);
});

const deleteFeedingRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/feeding-records/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a feeding record (only the recording Player may delete)",
  request: { params: catRecordParamSchema },
  responses: {
    204: { description: "Deleted" },
    401: invalidAccessTokenResponse,
    403: notRecorderResponse,
    404: recordNotFoundResponse,
  },
});

feedingRecordRoutes.openapi(deleteFeedingRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.deleteFeedingRecord(catId, id, auth.playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});
