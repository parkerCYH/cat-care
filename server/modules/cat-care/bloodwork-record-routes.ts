import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  errorResponseSchema,
  catIdParamSchema,
  recordTimeSchema,
  bloodworkStatusSchema,
  catRecordParamSchema,
  historyQuerySchema,
  authorizeMember,
} from "./route-shared.js";
import * as service from "./service.js";

const bloodworkValueSchema = z.number().nullable().optional();
const bloodworkValuesSchema = z.object({
  glu: bloodworkValueSchema,
  crea: bloodworkValueSchema,
  bun: bloodworkValueSchema,
  bunCrea: bloodworkValueSchema,
  tp: bloodworkValueSchema,
  alb: bloodworkValueSchema,
  glob: bloodworkValueSchema,
  albGlob: bloodworkValueSchema,
  alt: bloodworkValueSchema,
  alkp: bloodworkValueSchema,
  fpl: bloodworkValueSchema,
  na: bloodworkValueSchema,
  k: bloodworkValueSchema,
  naK: bloodworkValueSchema,
  cl: bloodworkValueSchema,
  osmCalc: bloodworkValueSchema,
  tt4: bloodworkValueSchema,
  wbc: bloodworkValueSchema,
  lym: bloodworkValueSchema,
  mono: bloodworkValueSchema,
  gran: bloodworkValueSchema,
  lymPercent: bloodworkValueSchema,
  monPercent: bloodworkValueSchema,
  graPercent: bloodworkValueSchema,
  hgb: bloodworkValueSchema,
  hct: bloodworkValueSchema,
  rbc: bloodworkValueSchema,
  mcv: bloodworkValueSchema,
  mch: bloodworkValueSchema,
  mchc: bloodworkValueSchema,
  rdwPercent: bloodworkValueSchema,
  rdwa: bloodworkValueSchema,
  plt: bloodworkValueSchema,
  mpv: bloodworkValueSchema,
});

const bloodworkRecordSchema = z
  .object({
    id: z.string().uuid(),
    catId: z.string().uuid(),
    recordedBy: z.string().uuid(),
    recordedAt: z.string(),
    status: bloodworkStatusSchema,
    createdAt: z.string(),
  })
  .merge(bloodworkValuesSchema);

const bloodworkBodySchema = z
  .object({
    recordedAt: recordTimeSchema.optional(),
  })
  .merge(bloodworkValuesSchema);

const updateBloodworkBodySchema = bloodworkBodySchema.extend({
  status: z.literal("confirmed").optional(),
});

export const bloodworkRecordRoutes = new OpenAPIHono();

const createBloodworkRecordRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bloodwork-records",
  tags: ["cat-care"],
  summary: "Manually record a bloodwork report for a cat (always created as confirmed)",
  request: {
    params: catIdParamSchema,
    body: { content: { "application/json": { schema: bloodworkBodySchema } } },
  },
  responses: {
    201: { description: "Recorded", content: { "application/json": { schema: bloodworkRecordSchema } } },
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

bloodworkRecordRoutes.openapi(createBloodworkRecordRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = c.req.valid("json");
  const record = await service.recordBloodworkRecord(catId, auth.playerId, body);
  return c.json(record, 201);
});

const listBloodworkRecordsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bloodwork-records",
  tags: ["cat-care"],
  summary: "List bloodwork records for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: {
      description: "History",
      content: { "application/json": { schema: z.array(bloodworkRecordSchema) } },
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

bloodworkRecordRoutes.openapi(listBloodworkRecordsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { from, to } = c.req.valid("query");
  const records = await service.listBloodworkRecords(catId, { from, to });
  return c.json(records, 200);
});

const updateBloodworkRecordRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/bloodwork-records/{id}",
  tags: ["cat-care"],
  summary: "Edit a bloodwork record's fields (only the recording Player may edit)",
  request: {
    params: catRecordParamSchema,
    body: { content: { "application/json": { schema: updateBloodworkBodySchema } } },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: bloodworkRecordSchema } } },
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

bloodworkRecordRoutes.openapi(updateBloodworkRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const body = c.req.valid("json");
  const result = await service.updateBloodworkRecord(catId, id, auth.playerId, body);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.json(result.record, 200);
});

const deleteBloodworkRecordRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/bloodwork-records/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a bloodwork record (only the recording Player may delete)",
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

bloodworkRecordRoutes.openapi(deleteBloodworkRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const result = await service.deleteBloodworkRecord(catId, id, auth.playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});
