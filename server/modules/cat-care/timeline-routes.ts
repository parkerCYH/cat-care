import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import {
  catIdParamSchema,
  taipeiDateFormat,
  stoolTypeSchema,
  methodSchema,
  fluidSiteSchema,
  vomitTypeSchema,
  bloodworkStatusSchema,
  foodSchema,
  authorizeActiveCatMember,
  invalidAccessTokenResponse,
  catNotFoundResponse,
} from "./route-shared.js";
import * as service from "./service.js";

const timelineBaseShape = { id: z.string().uuid(), occurredAt: z.string().datetime() };

const timelineItemSchema = z.discriminatedUnion("type", [
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("bowel"),
      stoolType: stoolTypeSchema.nullable(),
      isAbnormal: z.boolean(),
    })
    .openapi("TimelineBowelItem"),
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("feeding"),
      food: foodSchema,
      foodOther: z.string().nullable(),
      grams: z.number().nullable(),
      portions: z.number().nullable(),
    })
    .openapi("TimelineFeedingItem"),
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("vomit"),
      vomitType: vomitTypeSchema,
      vomitTypeOther: z.string().nullable(),
    })
    .openapi("TimelineVomitItem"),
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("fluid"),
      site: fluidSiteSchema,
      siteOther: z.string().nullable(),
      volumeMl: z.number().int(),
    })
    .openapi("TimelineFluidItem"),
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("weight"),
      weightGrams: z.number().int(),
      method: methodSchema.nullable(),
    })
    .openapi("TimelineWeightItem"),
  z
    .object({ ...timelineBaseShape, type: z.literal("bloodwork"), status: bloodworkStatusSchema })
    .openapi("TimelineBloodworkItem"),
  z
    .object({
      ...timelineBaseShape,
      type: z.literal("visit"),
      hospital: z.string().nullable(),
      reason: z.string().nullable(),
    })
    .openapi("TimelineVisitItem"),
]);

const TIMELINE_MAX_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

const timelineQuerySchema = z
  .object({ from: z.string().date(), to: z.string().date() })
  .refine((query) => query.from <= query.to, { message: "from must not be after to", path: ["from"] })
  .refine((query) => (Date.parse(query.to) - Date.parse(query.from)) / DAY_MS < TIMELINE_MAX_DAYS, {
    message: `range must not exceed ${TIMELINE_MAX_DAYS} days`,
    path: ["to"],
  });

export const timelineRoutes = new OpenAPIHono();

const getTimelineRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/timeline",
  tags: ["cat-care"],
  summary: "List all care records of a cat between ?from= and ?to= (Taipei dates, inclusive), newest first",
  request: { params: catIdParamSchema, query: timelineQuerySchema },
  responses: {
    200: {
      description: "Merged timeline",
      content: {
        "application/json": {
          schema: z.object({ items: z.array(timelineItemSchema), previousDate: z.string().date().nullable() }),
        },
      },
    },
    400: { description: "Missing or invalid date range" },
    401: invalidAccessTokenResponse,
    404: catNotFoundResponse,
  },
});

timelineRoutes.openapi(getTimelineRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeActiveCatMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { items, previousTime } = await service.getTimeline(catId, c.req.valid("query"));
  return c.json({ items, previousDate: previousTime ? taipeiDateFormat.format(previousTime) : null }, 200);
});
