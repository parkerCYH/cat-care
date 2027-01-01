import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { reportError } from "../../shared/error-report.js";
import { exceptionChain } from "../../shared/error-scrub.js";
import { AiUnavailable } from "../ai/index.js";
import { AiDailyLimitReached } from "./ai-limit.js";
import * as aiService from "./ai-service.js";
import { ADVICE_RECORD_MAX } from "../../shared/advice-limit.js";
import { authorizeMember, catIdParamSchema, catRecordParamSchema, errorResponse, invalidSessionResponse, jsonResponse } from "./route-shared.js";
import { TEXT_MAX_LENGTH } from "../../shared/text-limit.js";

export const catCareAiRoutes = new OpenAPIHono();

function logAiError(c: Context, error: Error) {
  console.error(JSON.stringify(exceptionChain(error)));
  reportError(c, error, 502);
}

function aiErrorResponse(c: Context, error: unknown) {
  if (error instanceof AiDailyLimitReached) return c.json({ error: "ai_daily_limit" }, 429);
  if (!(error instanceof AiUnavailable)) throw error;
  logAiError(c, error);
  return c.json({ error: "ai_unavailable" }, 502);
}

const memberErrors = {
  401: invalidSessionResponse,
  404: errorResponse("Not found"),
};

const aiErrors = { ...memberErrors, 429: errorResponse("AI daily limit reached"), 502: errorResponse("AI unavailable") };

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

const recognizeRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bloodwork-records/recognize",
  tags: ["cat-care"],
  request: { params: catIdParamSchema, body: { content: { "multipart/form-data": { schema: z.object({ photo: z.instanceof(File).openapi({ type: "string", format: "binary" }) }) } } } },
  responses: { 202: jsonResponse("Accepted", z.object({ jobId: z.string() })), ...aiErrors },
});

catCareAiRoutes.openapi(recognizeRoute, async (c) => {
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
    return aiErrorResponse(c, error);
  }
});

const requestHealthAdviceRoute = createRoute({
  method: "post",
  path: "/cats/{catId}/bloodwork-records/health-advice",
  tags: ["cat-care"],
  request: { params: catIdParamSchema, body: { content: { "application/json": { schema: z.object({ bloodworkRecordIds: z.array(z.string().uuid()).min(1).max(ADVICE_RECORD_MAX) }) } } } },
  responses: { 200: jsonResponse("Health advice", healthAdviceResponseSchema), ...aiErrors },
});

catCareAiRoutes.openapi(requestHealthAdviceRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const { bloodworkRecordIds } = c.req.valid("json");
  try {
    const advice = await aiService.getHealthAdvice(catId, auth.playerId, bloodworkRecordIds);
    if (!advice) return c.json({ error: "not_found" }, 404);
    return c.json({ ...advice, createdAt: advice.createdAt.toISOString() }, 200);
  } catch (error) {
    return aiErrorResponse(c, error);
  }
});

const listHealthAdviceRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bloodwork-records/{id}/health-advice",
  tags: ["cat-care"],
  request: { params: catRecordParamSchema },
  responses: { 200: jsonResponse("Health advice history", z.array(healthAdviceResponseSchema)), ...memberErrors },
});

catCareAiRoutes.openapi(listHealthAdviceRoute, async (c) => {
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
  responses: { 201: jsonResponse("Created", conversationSchema), ...memberErrors },
});

catCareAiRoutes.openapi(createConversationRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const conversation = await aiService.createConversation({ catId, createdBy: auth.playerId });
  return c.json({ ...conversation, createdAt: conversation.createdAt.toISOString() }, 201);
});

const listConversationsRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/conversations",
  tags: ["cat-care"],
  request: { params: catIdParamSchema },
  responses: { 200: jsonResponse("Conversations", z.array(conversationSchema)), ...memberErrors },
});

catCareAiRoutes.openapi(listConversationsRoute, async (c) => {
  const { catId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const conversations = await aiService.listConversationsForCat(catId);
  return c.json(conversations.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })), 200);
});

const listMessagesRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/conversations/{id}/messages",
  tags: ["cat-care"],
  request: { params: catRecordParamSchema },
  responses: { 200: jsonResponse("Messages", z.array(messageSchema)), ...memberErrors },
});

catCareAiRoutes.openapi(listMessagesRoute, async (c) => {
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
  request: { params: catRecordParamSchema, body: { content: { "application/json": { schema: z.object({ content: z.string().min(1).max(TEXT_MAX_LENGTH) }) } } } },
  responses: { 200: { description: "Reply stream" }, ...aiErrors },
});

catCareAiRoutes.openapi(sendMessageRoute, async (c) => {
  const { catId, id } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const { content } = c.req.valid("json");
  try {
    const stream = await aiService.sendMessage(catId, id, auth.playerId, content, (error) => logAiError(c, error));
    if (!stream) return c.json({ error: "not_found" }, 404);
    return c.body(stream, 200, { "content-type": "text/plain; charset=utf-8" });
  } catch (error) {
    return aiErrorResponse(c, error);
  }
});

const getBloodworkJobRoute = createRoute({
  method: "get",
  path: "/cats/{catId}/bloodwork-jobs/{jobId}",
  tags: ["cat-care"],
  request: { params: z.object({ catId: z.string(), jobId: z.string() }) },
  responses: { 200: jsonResponse("Job status", z.object({ status: z.enum(["processing", "success", "failed"]), bloodworkRecordId: z.string().nullable() })), ...memberErrors },
});

catCareAiRoutes.openapi(getBloodworkJobRoute, async (c) => {
  const { catId, jobId } = c.req.valid("param");
  const auth = await authorizeMember(c, catId);
  if (!auth.ok) return c.json({ error: auth.error }, auth.status);
  const job = await aiService.getBloodworkJob(catId, jobId);
  if (!job) return c.json({ error: "not_found" }, 404);
  return c.json(job, 200);
});
