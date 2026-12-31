import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  errorResponseSchema,
  catIdParamSchema,
  recordTimeSchema,
  vomitTypeSchema,
  catRecordParamSchema,
  historyQuerySchema,
  authorizeMember,
} from "./route-shared.js";
import * as service from "./service.js";

const vomitRecordSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  recordedBy: z.string().uuid(),
  recordedAt: z.string(),
  vomitType: vomitTypeSchema,
  vomitTypeOther: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string(),
});

const createVomitRecordBodySchema = z
  .object({
    recordedAt: recordTimeSchema.optional(),
    vomitType: vomitTypeSchema,
    vomitTypeOther: z.string().min(1).optional(),
    notes: z.string().optional(),
  })
  .refine((body) => body.vomitType === "other" || body.vomitTypeOther === undefined, {
    message: "vomitTypeOther must not be set unless vomitType is 'other'",
    path: ["vomitTypeOther"],
  })
  .refine((body) => body.vomitType !== "other" || Boolean(body.vomitTypeOther), {
    message: "vomitTypeOther is required when vomitType is 'other'",
    path: ["vomitTypeOther"],
  });

const updateVomitRecordBodySchema = z.object({
  recordedAt: recordTimeSchema.optional(),
  vomitType: vomitTypeSchema.optional(),
  vomitTypeOther: z.string().min(1).optional(),
  notes: z.string().optional(),
});

export const vomitRecordRoutes = new OpenAPIHono();

const createVomitRecordRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/vomit-records",
  tags: ["cat-care"],
  summary: "Record a vomiting episode for a cat",
  request: {
    params: catIdParamSchema,
    body: { content: { "application/json": { schema: createVomitRecordBodySchema } } },
  },
  responses: {
    201: { description: "Recorded", content: { "application/json": { schema: vomitRecordSchema } } },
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

vomitRecordRoutes.openapi(createVomitRecordRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const record = await service.recordVomit(catId, auth.playerId, c.req.valid("json"));
  return c.json(record, 201);
});

const listVomitRecordsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/vomit-records",
  tags: ["cat-care"],
  summary: "List vomit history for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: { description: "History", content: { "application/json": { schema: z.array(vomitRecordSchema) } } },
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

vomitRecordRoutes.openapi(listVomitRecordsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const records = await service.listVomitRecords(catId, c.req.valid("query"));
  return c.json(records, 200);
});

const updateVomitRecordRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/vomit-records/{id}",
  tags: ["cat-care"],
  summary: "Edit a vomit record (only the recording Player may edit)",
  request: {
    params: catRecordParamSchema,
    body: { content: { "application/json": { schema: updateVomitRecordBodySchema } } },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: vomitRecordSchema } } },
    400: {
      description: "vomitTypeOther is missing or set when not allowed",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original recorder",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat, or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

vomitRecordRoutes.openapi(updateVomitRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.updateVomitRecord(catId, id, auth.playerId, c.req.valid("json"));
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  if (result.kind === "invalid") return c.json({ error: result.message }, 400);
  return c.json(result.record, 200);
});

const deleteVomitRecordRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/vomit-records/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a vomit record (only the recording Player may delete)",
  request: { params: catRecordParamSchema },
  responses: {
    204: { description: "Deleted" },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original recorder",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat, or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

vomitRecordRoutes.openapi(deleteVomitRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.deleteVomitRecord(catId, id, auth.playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});
