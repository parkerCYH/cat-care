import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { readPlayerId } from "../auth/index.js";
import * as service from "./service.js";
import * as aiService from "./ai-service.js";
import { AiUnavailable } from "../ai/index.js";
import { reportError } from "../../shared/error-report.js";
import { exceptionChain } from "../../shared/error-scrub.js";
import type { Context } from "hono";

const errorResponseSchema = z.object({
  error: z.string(),
});

const catSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  birthdate: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  archivedAt: z.string().nullable().optional(),
  chipPlayerId: z.string().uuid().nullable().optional(),
  createdAt: z.string(),
});

const invitedPlayerSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
});

const catIdParamSchema = z.object({ catId: z.string().uuid() });

const taipeiDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const nonFutureDateSchema = z.string().date().refine(
  (value) => value <= taipeiDateFormat.format(new Date()),
  { message: "birthdate must not be in the future" },
);

const updateCatBodySchema = z.object({
  name: z.string().min(1).optional(),
  birthdate: nonFutureDateSchema.optional(),
  notes: z.string().optional(),
});

const stoolTypeSchema = z.enum(["normal", "hard", "soft", "watery", "bloody", "mucous"]);
const methodSchema = z.enum(["catScale", "holdAndSubtract", "other"]);

const bowelMovementSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  recordedBy: z.string().uuid(),
  recordedAt: z.string(),
  stoolType: stoolTypeSchema.nullable().optional(),
  isAbnormal: z.boolean(),
  notes: z.string().nullable().optional(),
  createdAt: z.string(),
});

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

const fluidSiteSchema = z.enum(["left", "right", "nape", "other"]);
const fluidTypeSchema = z.enum(["normalSaline", "lactatedRingers", "other"]);

const fluidInjectionSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  injectedBy: z.string().uuid(),
  injectedAt: z.string(),
  site: fluidSiteSchema,
  siteOther: z.string().nullable().optional(),
  volumeMl: z.number(),
  fluidType: fluidTypeSchema,
  fluidTypeOther: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string(),
});

const createFluidInjectionBodySchema = z
  .object({
    injectedAt: z.string().datetime().optional(),
    site: fluidSiteSchema,
    siteOther: z.string().min(1).optional(),
    volumeMl: z.number().int().positive(),
    fluidType: fluidTypeSchema,
    fluidTypeOther: z.string().min(1).optional(),
    notes: z.string().optional(),
  })
  .refine((body) => body.site === "other" || body.siteOther === undefined, {
    message: "siteOther must not be set unless site is 'other'",
    path: ["siteOther"],
  })
  .refine((body) => body.site !== "other" || Boolean(body.siteOther), {
    message: "siteOther is required when site is 'other'",
    path: ["siteOther"],
  })
  .refine((body) => body.fluidType === "other" || body.fluidTypeOther === undefined, {
    message: "fluidTypeOther must not be set unless fluidType is 'other'",
    path: ["fluidTypeOther"],
  })
  .refine((body) => body.fluidType !== "other" || Boolean(body.fluidTypeOther), {
    message: "fluidTypeOther is required when fluidType is 'other'",
    path: ["fluidTypeOther"],
  });

const updateFluidInjectionBodySchema = z.object({
  injectedAt: z.string().datetime().optional(),
  site: fluidSiteSchema.optional(),
  siteOther: z.string().min(1).optional(),
  volumeMl: z.number().int().positive().optional(),
  fluidType: fluidTypeSchema.optional(),
  fluidTypeOther: z.string().min(1).optional(),
  notes: z.string().optional(),
});

const vomitTypeSchema = z.enum(["hairball", "food", "liquid", "bile", "bloody", "other"]);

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
    recordedAt: z.string().datetime().optional(),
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
  recordedAt: z.string().datetime().optional(),
  vomitType: vomitTypeSchema.optional(),
  vomitTypeOther: z.string().min(1).optional(),
  notes: z.string().optional(),
});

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

const bloodworkStatusSchema = z.enum(["draft", "confirmed"]);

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
    recordedAt: z.string().datetime().optional(),
  })
  .merge(bloodworkValuesSchema);

const updateBloodworkBodySchema = bloodworkBodySchema.extend({
  status: z.literal("confirmed").optional(),
});

const catRecordParamSchema = z.object({ catId: z.string().uuid(), id: z.string().uuid() });
const historyQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

export const catCareRoutes = new OpenAPIHono();

const createCatRoute = createRoute({
  method: "post",
  path: "/cats",
  tags: ["cat-care"],
  summary: "Create a cat (caller Player becomes its first member)",
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({
            name: z.string().min(1),
            birthdate: z.string().optional(),
            notes: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: "Cat created", content: { "application/json": { schema: catSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(createCatRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const body = c.req.valid("json");
  const cat = await service.createCat(playerId, body);
  return c.json(cat, 201);
});

const listCatsRoute = createRoute({
  method: "get",
  path: "/cats",
  tags: ["cat-care"],
  summary: "List cats the caller Player belongs to",
  responses: {
    200: { description: "Cats", content: { "application/json": { schema: z.array(catSchema) } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(listCatsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const cats = await service.listCatsForPlayer(playerId);
  return c.json(cats, 200);
});

const getCatRoute = createRoute({
  method: "get",
  path: "/cats/{catId}",
  tags: ["cat-care"],
  summary: "Get a single cat (caller must be a member)",
  request: { params: catIdParamSchema },
  responses: {
    200: { description: "Cat", content: { "application/json": { schema: catSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(getCatRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  const cat = await service.getCatForPlayer(catId, playerId);
  if (!cat) {
    return c.json({ error: "not_found" }, 404);
  }

  return c.json(cat, 200);
});

const updateCatRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}",
  tags: ["cat-care"],
  summary: "Update a cat's basic profile (name/birthdate/notes; caller must be a member)",
  request: {
    params: catIdParamSchema,
    body: { content: { "application/json": { schema: updateCatBodySchema } } },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: catSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(updateCatRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = c.req.valid("json");
  const cat = await service.updateCat(catId, body);
  return c.json(cat, 200);
});

const archiveCatRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}",
  tags: ["cat-care"],
  summary: "Archive a cat (soft delete; caller must be a member)",
  request: { params: catIdParamSchema },
  responses: {
    200: { description: "Archived", content: { "application/json": { schema: catSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(archiveCatRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const cat = await service.archiveCat(catId);
  return c.json(cat, 200);
});

const listCatPlayersRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/players",
  tags: ["cat-care"],
  summary: "List the Players (co-caretakers) currently on a cat (caller must be a member)",
  request: { params: catIdParamSchema },
  responses: {
    200: {
      description: "Members",
      content: { "application/json": { schema: z.array(invitedPlayerSchema) } },
    },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found or caller is not a member",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(listCatPlayersRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const players = await service.listCatPlayers(catId);
  return c.json(players, 200);
});

const invitePlayerRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/players",
  tags: ["cat-care"],
  summary: "Invite an existing Player (by email) to join a cat (caller must be a member)",
  request: {
    params: catIdParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({ email: z.string().email() }),
        },
      },
    },
  },
  responses: {
    201: { description: "Joined", content: { "application/json": { schema: invitedPlayerSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found, caller is not a member, or no Player exists for that email",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(invitePlayerRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { email } = c.req.valid("json");
  const result = await service.invitePlayer(catId, email);
  if (result.kind === "player_not_found") return c.json({ error: "player_not_found" }, 404);
  return c.json(result.player, 201);
});

const leaveCatRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/players/me",
  tags: ["cat-care"],
  summary: "Leave a cat (caller only; the chip-registration custodian must transfer first)",
  request: { params: catIdParamSchema },
  responses: {
    204: { description: "Left" },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Caller is not a member of this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    409: {
      description: "Caller is the chip-registration custodian, or leaving would orphan the cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(leaveCatRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  const result = await service.leaveCat(catId, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "conflict") return c.json({ error: result.reason }, 409);
  return c.body(null, 204);
});

const setChipPlayerRoute = createRoute({
  method: "put",
  path: "/cats/{catId}/chip-player",
  tags: ["cat-care"],
  summary: "Set or transfer the chip-registration custodian (target must already be a member)",
  request: {
    params: catIdParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({ email: z.string().email() }),
        },
      },
    },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: catSchema } } },
    401: {
      description: "Missing or invalid session",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Cat not found, caller is not a member, or no Player exists for that email",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    409: {
      description: "Target Player is not yet a member of this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(setChipPlayerRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { email } = c.req.valid("json");
  const result = await service.setChipPlayer(catId, email);
  if (result.kind === "player_not_found") return c.json({ error: "player_not_found" }, 404);
  if (result.kind === "not_a_member") return c.json({ error: "not_a_member" }, 409);
  return c.json(result.cat, 200);
});


const createBowelMovementRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bowel-movements",
  tags: ["cat-care"],
  summary: "Record a bowel movement for a cat",
  request: {
    params: catIdParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({
            recordedAt: z.string().datetime().optional(),
            stoolType: stoolTypeSchema.optional(),
            isAbnormal: z.boolean().optional(),
            notes: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    201: { description: "Recorded", content: { "application/json": { schema: bowelMovementSchema } } },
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

catCareRoutes.openapi(createBowelMovementRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = c.req.valid("json");
  const record = await service.recordBowelMovement(catId, playerId, body);
  return c.json(record, 201);
});

const listBowelMovementsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bowel-movements",
  tags: ["cat-care"],
  summary: "List bowel movement history for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: {
      description: "History",
      content: { "application/json": { schema: z.array(bowelMovementSchema) } },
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

catCareRoutes.openapi(listBowelMovementsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { from, to } = c.req.valid("query");
  const records = await service.listBowelMovements(catId, { from, to });
  return c.json(records, 200);
});

const updateBowelMovementRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/bowel-movements/{id}",
  tags: ["cat-care"],
  summary: "Edit a bowel movement record (only the recording Player may edit)",
  request: {
    params: catRecordParamSchema,
    body: {
      content: {
        "application/json": {
          schema: z.object({
            recordedAt: z.string().datetime().optional(),
            stoolType: stoolTypeSchema.optional(),
            isAbnormal: z.boolean().optional(),
            notes: z.string().optional(),
          }),
        },
      },
    },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: bowelMovementSchema } } },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original recorder",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(updateBowelMovementRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const body = c.req.valid("json");
  const result = await service.updateBowelMovement(catId, id, playerId, body);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.json(result.record, 200);
});

const deleteBowelMovementRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/bowel-movements/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a bowel movement record (only the recording Player may delete)",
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
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(deleteBowelMovementRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const result = await service.deleteBowelMovement(catId, id, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});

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
            measuredAt: z.string().datetime().optional(),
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

catCareRoutes.openapi(createWeightRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = c.req.valid("json");
  const record = await service.recordWeight(catId, playerId, body);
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

catCareRoutes.openapi(listWeightRecordsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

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
            measuredAt: z.string().datetime().optional(),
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
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(updateWeightRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const body = c.req.valid("json");
  const result = await service.updateWeightRecord(catId, id, playerId, body);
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
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(deleteWeightRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const result = await service.deleteWeightRecord(catId, id, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});

const createFluidInjectionRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/fluid-injections",
  tags: ["cat-care"],
  summary: "Record a subcutaneous fluid injection for a cat",
  request: {
    params: catIdParamSchema,
    body: { content: { "application/json": { schema: createFluidInjectionBodySchema } } },
  },
  responses: {
    201: { description: "Recorded", content: { "application/json": { schema: fluidInjectionSchema } } },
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

catCareRoutes.openapi(createFluidInjectionRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = c.req.valid("json");
  const record = await service.recordFluidInjection(catId, playerId, body);
  return c.json(record, 201);
});

const listFluidInjectionsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/fluid-injections",
  tags: ["cat-care"],
  summary: "List fluid injection history for a cat (optionally filtered by ?from=&to= date range)",
  request: { params: catIdParamSchema, query: historyQuerySchema },
  responses: {
    200: {
      description: "History",
      content: { "application/json": { schema: z.array(fluidInjectionSchema) } },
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

catCareRoutes.openapi(listFluidInjectionsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { from, to } = c.req.valid("query");
  const records = await service.listFluidInjections(catId, { from, to });
  return c.json(records, 200);
});

const updateFluidInjectionRoute = createRoute({
  method: "patch",
  path: "/cats/{catId}/fluid-injections/{id}",
  tags: ["cat-care"],
  summary: "Edit a fluid injection record (only the injecting Player may edit)",
  request: {
    params: catRecordParamSchema,
    body: { content: { "application/json": { schema: updateFluidInjectionBodySchema } } },
  },
  responses: {
    200: { description: "Updated", content: { "application/json": { schema: fluidInjectionSchema } } },
    400: {
      description: "site/fluidType 'other' free-text field is missing or set when not allowed",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original injector",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(updateFluidInjectionRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const body = c.req.valid("json");
  const result = await service.updateFluidInjection(catId, id, playerId, body);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  if (result.kind === "invalid") return c.json({ error: result.message }, 400);
  return c.json(result.record, 200);
});

const deleteFluidInjectionRoute = createRoute({
  method: "delete",
  path: "/cats/{catId}/fluid-injections/{id}",
  tags: ["cat-care"],
  summary: "Hard-delete a fluid injection record (only the injecting Player may delete)",
  request: { params: catRecordParamSchema },
  responses: {
    204: { description: "Deleted" },
    401: {
      description: "Missing or invalid access token",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    403: {
      description: "Player is not the original injector",
      content: { "application/json": { schema: errorResponseSchema } },
    },
    404: {
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(deleteFluidInjectionRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const result = await service.deleteFluidInjection(catId, id, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});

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

catCareRoutes.openapi(createVomitRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const record = await service.recordVomit(catId, playerId, c.req.valid("json"));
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

catCareRoutes.openapi(listVomitRecordsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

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

catCareRoutes.openapi(updateVomitRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const result = await service.updateVomitRecord(catId, id, playerId, c.req.valid("json"));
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

catCareRoutes.openapi(deleteVomitRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const result = await service.deleteVomitRecord(catId, id, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});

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

catCareRoutes.openapi(createBloodworkRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const body = c.req.valid("json");
  const record = await service.recordBloodworkRecord(catId, playerId, body);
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

catCareRoutes.openapi(listBloodworkRecordsRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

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
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(updateBloodworkRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const body = c.req.valid("json");
  const result = await service.updateBloodworkRecord(catId, id, playerId, body);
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
      description: "Record not found for this cat",
      content: { "application/json": { schema: errorResponseSchema } },
    },
  },
});

catCareRoutes.openapi(deleteBloodworkRecordRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId, id } = c.req.valid("param");
  const result = await service.deleteBloodworkRecord(catId, id, playerId);
  if (result.kind === "not_found") return c.json({ error: "not_found" }, 404);
  if (result.kind === "forbidden") return c.json({ error: "forbidden" }, 403);
  return c.body(null, 204);
});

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

catCareRoutes.openapi(getTimelineRoute, async (c) => {
  const playerId = await readPlayerId(c);
  if (!playerId) return c.json({ error: "unauthorized" }, 401);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { items, previousTime } = await service.getTimeline(catId, c.req.valid("query"));
  return c.json({ items, previousDate: previousTime ? taipeiDateFormat.format(previousTime) : null }, 200);
});

function logAiError(c: Context, error: Error) {
  console.error(JSON.stringify(exceptionChain(error)));
  reportError(c, error, 502);
}

function aiUnavailable(c: Context, error: unknown) {
  if (!(error instanceof AiUnavailable)) throw error;
  logAiError(c, error);
  return c.json({ error: "ai_unavailable" }, 502);
}

const json = <T extends z.ZodTypeAny>(description: string, schema: T) => ({
  description,
  content: { "application/json": { schema } },
});

const memberErrors = {
  401: json("Missing or invalid session", errorResponseSchema),
  404: json("Not found", errorResponseSchema),
};

const aiErrors = { ...memberErrors, 502: json("AI unavailable", errorResponseSchema) };

const healthAdviceResponseSchema = z.object({
  id: z.string().uuid(),
  requestedBy: z.string().uuid(),
  advice: z.object({
    abnormalFindings: z.array(z.string()),
    possibleCauses: z.array(z.string()),
    recommendedActions: z.array(z.string()),
  }),
  bloodworkRecordIds: z.array(z.string().uuid()),
  createdAt: z.string(),
});

const conversationSchema = z.object({
  id: z.string().uuid(),
  catId: z.string().uuid(),
  createdBy: z.string().uuid(),
  createdAt: z.string(),
});

const messageSchema = z.object({
  id: z.string().uuid(),
  conversationId: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  createdAt: z.string(),
});

async function authorizeMember(c: Context, catId: string) {
  const playerId = await readPlayerId(c);
  if (!playerId) return { ok: false as const, status: 401 as const, error: "unauthorized" };
  if (!z.string().uuid().safeParse(catId).success || !(await service.isCatMember(catId, playerId))) return { ok: false as const, status: 404 as const, error: "not_found" };
  return { ok: true as const, playerId };
}

const recognizeRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bloodwork-records/recognize",
  tags: ["cat-care"],
  request: { params: catIdParamSchema, body: { content: { "multipart/form-data": { schema: z.object({ photo: z.instanceof(File).openapi({ type: "string", format: "binary" }) }) } } } },
  responses: { 202: json("Accepted", z.object({ jobId: z.string() })), ...aiErrors },
});

catCareRoutes.openapi(recognizeRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const { photo } = c.req.valid("form");
  try {
    const jobId = await aiService.startBloodworkRecognition(
      catId,
      auth.playerId,
      { data: new Uint8Array(await photo.arrayBuffer()), mediaType: photo.type || "image/jpeg" },
      (error) => logAiError(c, error),
    );
    return c.json({ jobId }, 202);
  } catch (error) {
    return aiUnavailable(c, error);
  }
});

const requestHealthAdviceRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bloodwork-records/health-advice",
  tags: ["cat-care"],
  request: { params: catIdParamSchema, body: { content: { "application/json": { schema: z.object({ bloodworkRecordIds: z.array(z.string().uuid()).min(1) }) } } } },
  responses: { 200: json("Health advice", healthAdviceResponseSchema), ...aiErrors },
});

catCareRoutes.openapi(requestHealthAdviceRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const { bloodworkRecordIds } = c.req.valid("json");
  try {
    const advice = await aiService.getHealthAdvice(catId, auth.playerId, bloodworkRecordIds);
    if (!advice) return c.json({ error: "not_found" }, 404);
    return c.json({ ...advice, createdAt: advice.createdAt.toISOString() }, 200);
  } catch (error) {
    return aiUnavailable(c, error);
  }
});

const listHealthAdviceRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bloodwork-records/{id}/health-advice",
  tags: ["cat-care"],
  request: { params: catRecordParamSchema },
  responses: { 200: json("Health advice history", z.array(healthAdviceResponseSchema)), ...memberErrors },
});

catCareRoutes.openapi(listHealthAdviceRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const history = await aiService.getHealthAdviceHistory(catId, id);
  if (!history) return c.json({ error: "not_found" }, 404);
  return c.json(history.map((advice) => ({ ...advice, createdAt: advice.createdAt.toISOString() })), 200);
});

const createConversationRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/conversations",
  tags: ["cat-care"],
  request: { params: catIdParamSchema },
  responses: { 201: json("Created", conversationSchema), ...memberErrors },
});

catCareRoutes.openapi(createConversationRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const conversation = (await aiService.createConversation(catId, auth.playerId))!;
  return c.json({ ...conversation, createdAt: conversation.createdAt.toISOString() }, 201);
});

const listConversationsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/conversations",
  tags: ["cat-care"],
  request: { params: catIdParamSchema },
  responses: { 200: json("Conversations", z.array(conversationSchema)), ...memberErrors },
});

catCareRoutes.openapi(listConversationsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const conversations = await aiService.listConversations(catId);
  return c.json(conversations.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), 200);
});

const listMessagesRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/conversations/{id}/messages",
  tags: ["cat-care"],
  request: { params: catRecordParamSchema },
  responses: { 200: json("Messages", z.array(messageSchema)), ...memberErrors },
});

catCareRoutes.openapi(listMessagesRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const rows = await aiService.listMessages(catId, id);
  if (!rows) return c.json({ error: "not_found" }, 404);
  return c.json(rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), 200);
});

const sendMessageRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/conversations/{id}/messages",
  tags: ["cat-care"],
  request: { params: catRecordParamSchema, body: { content: { "application/json": { schema: z.object({ content: z.string().min(1) }) } } } },
  responses: { 200: { description: "Reply stream" }, ...aiErrors },
});

catCareRoutes.openapi(sendMessageRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const { content } = c.req.valid("json");
  try {
    const stream = await aiService.sendMessage(catId, id, content, (error) => logAiError(c, error));
    if (!stream) return c.json({ error: "not_found" }, 404);
    return c.body(stream, 200, { "content-type": "text/plain; charset=utf-8" });
  } catch (error) {
    return aiUnavailable(c, error);
  }
});

const getBloodworkJobRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bloodwork-jobs/{jobId}",
  tags: ["cat-care"],
  request: { params: z.object({ catId: z.string(), jobId: z.string() }) },
  responses: { 200: json("Job status", z.object({ status: z.enum(["processing", "success", "failed"]), bloodworkRecordId: z.string().nullable() })), ...memberErrors },
});

catCareRoutes.openapi(getBloodworkJobRoute, async (c) => {
  const { catId, jobId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const job = await aiService.getBloodworkJob(catId, jobId);
  if (!job) return c.json({ error: "not_found" }, 404);
  return c.json(job, 200);
});
