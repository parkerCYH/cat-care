import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  errorResponseSchema,
  catIdParamSchema,
  recordTimeSchema,
  methodSchema,
  catRecordParamSchema,
  historyQuerySchema,
  authorizeMember,
} from "./route-shared.js";
import * as service from "./service.js";

const weightRecordSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  measuredBy: z.string().uuid(),
  measuredAt: z.string(),
  weightGrams: z.number(),
  method: methodSchema.nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string(),
});

export const weightRecordRoutes = new OpenAPIHono();

const createWeightRecordRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/weight-records",
  tags: ["cat-care"],
  summary: "Record a weight measurement for a cat",
  request: {
    params: catIdParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({
            measuredAt: recordTimeSchema.optional(),
            weightGrams: z.number().int().positive(),
            method: methodSchema.optional(),
            notes: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: "Recorded", content: { "application/json": { schema: weightRecordSchema } } },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

weightRecordRoutes.openapi(createWeightRecordRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = c.req.valid("json");
  const record = await service.recordWeight(catId, auth.playerId, body);
  return c.json(record, 201);
});

const listWeightRecordsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/weight-records",
  tags: ["cat-care"],
  summary: "List weight history for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: {
      description: "History",
      content: { "application/json": { schema: z.array(weightRecordSchema) } },
    },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

weightRecordRoutes.openapi(listWeightRecordsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { from, to } = c.req.valid("query");
  const records = await service.listWeightRecords(catId, { from, to });
  return c.json(records, 200);
});

const updateWeightRecordRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/weight-records/{id}",
  tags: ["cat-care"],
  summary: "Edit a weight record (only the measuring Player may edit)",
  request: {
    params: catRecordParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({
            measuredAt: recordTimeSchema.optional(),
            weightGrams: z.number().int().positive().optional(),
            method: methodSchema.optional(),
            notes: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: weightRecordSchema } } },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original measurer",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat, or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

weightRecordRoutes.openapi(updateWeightRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const body = c.req.valid("json");
  const result = await service.updateWeightRecord(catId, id, auth.playerId, body);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.json(result.record, 200);
});

const deleteWeightRecordRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/weight-records/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a weight record (only the measuring Player may delete)",
  request: { params: catRecordParamSchema },
  responses: {
    204: { description: "Deleted" },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original measurer",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat, or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

weightRecordRoutes.openapi(deleteWeightRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const result = await service.deleteWeightRecord(catId, id, auth.playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});
