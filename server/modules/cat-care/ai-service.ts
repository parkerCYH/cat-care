import { waitUntil } from "@vercel/functions";
import { assertAiConfigured, generateHealthAdvice, recognizeBloodworkPhoto, streamChatReply } from "../ai/index.js";
import { type AiUsage, reserveAiUsage } from "./ai-limit.js";
import * as repo from "./repository.js";

const STALE_JOB_MS = 330_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function omit<T extends object, K extends keyof T & string>(row: T, ...keys: K[]) {
  return Object.fromEntries(Object.entries(row).filter(([key]) => !(keys as string[]).includes(key))) as Omit<T, K>;
}

export { createConversation, listConversationsForCat } from "./repository.js";

export async function startBloodworkRecognition(
  catId: string,
  playerId: string,
  photo: { data: Uint8Array; mediaType: string },
  onError: (error: Error) => void,
) {
  assertAiConfigured();
  const usage = await reserveAiUsage(playerId, "bloodwork_recognition");
  const jobId = await usage.prepare(() => repo.createBloodworkJob(catId, playerId));
  waitUntil(runRecognition(jobId, photo, usage).catch(onError));
  return jobId;
}

async function runRecognition(jobId: string, photo: { data: Uint8Array; mediaType: string }, usage: AiUsage) {
  try {
    const values = await usage.settle(() => recognizeBloodworkPhoto(photo));
    await repo.finishBloodworkJob(jobId, "success", (tx, job) =>
      repo.createDraftBloodworkRecord(tx, job.catId, job.requestedBy, values),
    );
  } catch (error) {
    await repo.finishBloodworkJob(jobId, "failed");
    throw error;
  }
}

export async function getBloodworkJob(catId: string, jobId: string) {
  if (!UUID.test(jobId)) return undefined;
  let job = await repo.findBloodworkJob(jobId);
  if (!job || job.catId !== catId) return undefined;
  if (job.status === "processing" && Date.now() - job.createdAt.getTime() > STALE_JOB_MS) {
    await repo.finishBloodworkJob(jobId, "failed");
    job = (await repo.findBloodworkJob(jobId))!;
  }
  return { status: job.status, bloodworkRecordId: job.bloodworkRecordId };
}

export async function getHealthAdvice(catId: string, playerId: string, bloodworkRecordIds: string[]) {
  const records = await repo.findBloodworkRecordsByIds(catId, bloodworkRecordIds);
  if (records.length !== bloodworkRecordIds.length) return undefined;

  const usage = await reserveAiUsage(playerId, "health_advice");
  const advice = await usage.settle(() =>
    generateHealthAdvice(records.map((record) => omit(record, "id", "catId", "recordedBy", "recordedAt", "status", "createdAt"))),
  );
  const row = await repo.createHealthAdvice({ requestedBy: playerId, advice, bloodworkRecordIds });
  return { ...row!, bloodworkRecordIds };
}

export async function getHealthAdviceHistory(catId: string, bloodworkRecordId: string) {
  const record = await repo.findBloodworkRecordById(bloodworkRecordId);
  if (!record || record.catId !== catId) return undefined;
  return repo.listHealthAdviceForBloodworkRecord(bloodworkRecordId);
}

async function findConversation(catId: string, conversationId: string) {
  const conversation = await repo.findConversationById(conversationId);
  return conversation?.catId === catId ? conversation : undefined;
}

export async function listMessages(catId: string, conversationId: string) {
  if (!(await findConversation(catId, conversationId))) return undefined;
  return repo.listMessagesForConversation(conversationId);
}

async function gatherCatCareData(catId: string) {
  const [cat, bowel, weight, fluid, vomit, bloodwork, feeding] = await Promise.all([
    repo.findCatById(catId),
    repo.listBowelMovements(catId),
    repo.listWeightRecords(catId),
    repo.listFluidInjections(catId),
    repo.listVomitRecords(catId),
    repo.listBloodworkRecords(catId),
    repo.listFeedingRecords(catId),
  ]);

  return {
    cat: { name: cat?.name ?? "", birthdate: cat?.birthdate ?? null, notes: cat?.notes ?? null },
    bowelMovements: bowel.map((row) => omit(row, "id", "catId", "recordedBy")),
    weightRecords: weight.map((row) => omit(row, "id", "catId", "measuredBy")),
    fluidInjections: fluid.map((row) => omit(row, "id", "catId", "injectedBy")),
    vomitRecords: vomit.map((row) => omit(row, "id", "catId", "recordedBy")),
    bloodworkRecords: bloodwork.map((row) => omit(row, "id", "catId", "recordedBy")),
    feedingRecords: feeding.map((row) => omit(row, "id", "catId", "recordedBy")),
  };
}

async function startReply(catId: string, conversationId: string, content: string) {
  if (!(await repo.createMessage({ conversationId, role: "user", content }))) return undefined;

  const [catCareData, history] = await Promise.all([
    gatherCatCareData(catId),
    repo.listMessagesForConversation(conversationId),
  ]);
  return streamChatReply(
    catCareData,
    history.map((message) => ({ role: message.role, content: message.content })),
  );
}

async function readReply(stream: ReadableStream<Uint8Array>) {
  const reply = await new Response(stream).text();
  if (!reply) throw new Error("AI reply is empty");
  return reply;
}

export async function sendMessage(
  catId: string,
  conversationId: string,
  playerId: string,
  content: string,
  onError: (error: Error) => void,
) {
  if (!(await findConversation(catId, conversationId))) return undefined;
  assertAiConfigured();
  const usage = await reserveAiUsage(playerId, "chat");
  const chunks = await usage.prepare(() => startReply(catId, conversationId, content));
  if (!chunks) return undefined;

  const replyStream = new ReadableStream<string>({
    async pull(controller) {
      const next = await chunks.next();
      if (next.done) controller.close();
      else controller.enqueue(next.value);
    },
  });
  const [toClient, toStore] = replyStream.pipeThrough(new TextEncoderStream()).tee();
  waitUntil(
    usage
      .settle(() => readReply(toStore))
      .then((reply) => repo.createMessage({ conversationId, role: "assistant", content: reply }))
      .catch(onError),
  );
  return toClient;
}
