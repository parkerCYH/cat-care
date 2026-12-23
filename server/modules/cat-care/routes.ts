import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { readPlayerId } from "../auth/index.js";
import * as service from "./service.js";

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
const catRecordParamSchema = z.object({ catId: z.string().uuid(), id: z.string().uuid() });
const historyQuerySchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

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

type AuthResult = { ok: true; playerId: string } | { ok: false; status: 401; error: string };

async function authenticatePlayer(c: Context): Promise<AuthResult> {
  const playerId = await readPlayerId(c);
  return playerId ? { ok: true, playerId } : { ok: false, status: 401, error: "unauthorized" };
}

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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const body = c.req.valid("json");
  const cat = await service.createCat(auth.playerId, body);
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const cats = await service.listCatsForPlayer(auth.playerId);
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  const cat = await service.getCatForPlayer(catId, auth.playerId);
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, auth.playerId))) {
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, auth.playerId))) {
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, auth.playerId))) {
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, auth.playerId))) {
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  const result = await service.leaveCat(catId, auth.playerId);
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
  const auth = await authenticatePlayer(c);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);

  const { catId } = c.req.valid("param");
  if (!(await service.isCatMember(catId, auth.playerId))) {
    return c.json({ error: "not_found" }, 404);
  }

  const { email } = c.req.valid("json");
  const result = await service.setChipPlayer(catId, email);
  if (result.kind === "player_not_found") return c.json({ error: "player_not_found" }, 404);
  if (result.kind === "not_a_member") return c.json({ error: "not_a_member" }, 409);
  return c.json(result.cat, 200);
});

