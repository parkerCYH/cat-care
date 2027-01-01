import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  authorizeActiveCatMember,
  catIdParamSchema,
  catNotFoundResponse,
  catRecordParamSchema,
  errorResponse,
  invalidAccessTokenResponse,
  jsonResponse,
  recordNotFoundResponse,
  taipeiDateFormat,
} from "./route-shared.js";
import * as service from "./service.js";

const visitDateSchema = z
  .string()
  .date()
  .refine((value) => value <= taipeiDateFormat.format(new Date()), { message: "visit date must not be in the future" });

const visitTextSchema = z.string().nullable().optional();

const visitBodyShape = {
  hospital: visitTextSchema,
  reason: visitTextSchema,
  vetAdvice: visitTextSchema,
  medication: visitTextSchema,
  nextVisitDate: z.string().date().nullable().optional(),
  bloodworkRecordId: z.string().uuid().nullable().optional(),
};

const visitRecordSchema = z
  .object({
    id: z.string().uuid(),
    catId: z.string().uuid(),
    visitDate: z.string().date(),
    hospital: z.string().nullable(),
    reason: z.string().nullable(),
    vetAdvice: z.string().nullable(),
    medication: z.string().nullable(),
    nextVisitDate: z.string().date().nullable(),
    bloodworkRecordId: z.string().uuid().nullable(),
    recordedBy: z.string().uuid(),
    recordedByName: z.string().nullable(),
    createdAt: z.string(),
  })
  .openapi("VisitRecord");

const toResponse = <T extends { createdAt: Date }>(record: T) => ({
  ...record,
  createdAt: record.createdAt.toISOString(),
});

const invalidVisitResponse = errorResponse("Invalid visit date, next visit date or bloodwork record");

export const visitRecordRoutes = new OpenAPIHono();

const createVisitRecordRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/visit-records",
  tags: ["cat-care"],
  summary: "Record a vet visit for a cat",
  request: {
    params: catIdParamSchema,
    body: { content: { "application/json": { schema: z.object({ visitDate: visitDateSchema, ...visitBodyShape }) } } },
  },
  responses: {
    201: jsonResponse("Recorded", visitRecordSchema),
    400: invalidVisitResponse,
    401: invalidAccessTokenResponse,
    404: catNotFoundResponse,
  },
});

visitRecordRoutes.openapi(createVisitRecordRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeActiveCatMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.recordVisit(catId, auth.playerId, c.req.valid("json"));
  if (result.kind !== "ok") return c.json({ error: result.kind }, 400);
  return c.json(toResponse(result.record), 201);
});

const listVisitRecordsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/visit-records",
  tags: ["cat-care"],
  summary: "List all vet visits of a cat, newest visit date first",
  request: { params: catIdParamSchema },
  responses: {
    200: jsonResponse("Visits", z.array(visitRecordSchema)),
    401: invalidAccessTokenResponse,
    404: catNotFoundResponse,
  },
});

visitRecordRoutes.openapi(listVisitRecordsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeActiveCatMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const records = await service.listVisitRecords(catId);
  return c.json(records.map(toResponse), 200);
});

const updateVisitRecordRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/visit-records/{id}",
  tags: ["cat-care"],
  summary: "Edit a vet visit (any caregiver of the cat may edit)",
  request: {
    params: catRecordParamSchema,
    body: {
      content: {
        "application/json": { schema: z.object({ visitDate: visitDateSchema.optional(), ...visitBodyShape }) },
      },
    },
  },
  responses: {
    200: jsonResponse("Updated", visitRecordSchema),
    400: invalidVisitResponse,
    401: invalidAccessTokenResponse,
    404: recordNotFoundResponse,
  },
});

visitRecordRoutes.openapi(updateVisitRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeActiveCatMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.updateVisitRecord(catId, id, c.req.valid("json"));
  if (result.kind === "not_found") return c.json({ error: result.kind }, 404);
  if (result.kind !== "ok") return c.json({ error: result.kind }, 400);
  return c.json(toResponse(result.record), 200);
});

const deleteVisitRecordRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/visit-records/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a vet visit (any caregiver of the cat may delete)",
  request: { params: catRecordParamSchema },
  responses: {
    204: { description: "Deleted" },
    401: invalidAccessTokenResponse,
    404: recordNotFoundResponse,
  },
});

visitRecordRoutes.openapi(deleteVisitRecordRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeActiveCatMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const result = await service.deleteVisitRecord(catId, id);
  if (result.kind !== "ok") return c.json({ error: "not_found" }, 404);
  return c.body(null, 204);
});
