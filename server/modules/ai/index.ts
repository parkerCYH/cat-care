import { createGateway } from "@ai-sdk/gateway";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output, streamText, type LanguageModel } from "ai";
import type { z } from "@hono/zod-openapi";
import { env } from "../../shared/env.js";
import { BLOODWORK_PROMPT, HEALTH_ADVICE_PROMPT, SYSTEM_PROMPT_PREFIX } from "./prompts.js";
import { bloodworkValuesSchema, healthAdviceSchema } from "./schemas.js";

const DEFAULT_GATEWAY_MODEL = "google/gemini-2.5-flash";
const AI_TIMEOUT_MS = 240_000;

export class AiUnavailable extends Error {}

let replacementModel: LanguageModel | undefined;

export function replaceAiModel(model: LanguageModel) {
  replacementModel = model;
}

function selectModel(): LanguageModel {
  if (replacementModel) return replacementModel;
  const provider = env.AI_PROVIDER ?? "gateway";
  if (provider === "gateway") return createGateway()(env.AI_GATEWAY_MODEL ?? DEFAULT_GATEWAY_MODEL);
  if (provider !== "google") throw new AiUnavailable("unknown AI_PROVIDER");
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey || !env.AI_GOOGLE_MODEL) throw new AiUnavailable("google AI needs both an API key and a model");
  return createGoogleGenerativeAI({ apiKey })(env.AI_GOOGLE_MODEL);
}

export function assertAiConfigured() {
  selectModel();
}

function requestFailed(error: unknown) {
  return new AiUnavailable(`AI request failed: ${error instanceof Error ? error.constructor.name : "unknown"}`);
}

export async function recognizeBloodworkPhoto(photo: { data: Uint8Array; mediaType: string }) {
  const model = selectModel();
  try {
    const { output } = await generateText({
      model,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
      output: Output.object({ schema: bloodworkValuesSchema }),
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: BLOODWORK_PROMPT },
            { type: "file", data: photo.data, mediaType: photo.mediaType },
          ],
        },
      ],
    });
    return output;
  } catch (error) {
    throw requestFailed(error);
  }
}

export async function generateHealthAdvice(records: z.infer<typeof bloodworkValuesSchema>[]) {
  const model = selectModel();
  try {
    const { output } = await generateText({
      model,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(AI_TIMEOUT_MS),
      output: Output.object({ schema: healthAdviceSchema }),
      messages: [{ role: "user", content: `${HEALTH_ADVICE_PROMPT}\n\n驗血數據:\n${JSON.stringify(records, null, 2)}` }],
    });
    return output;
  } catch (error) {
    throw requestFailed(error);
  }
}

export async function streamChatReply(catCareData: object, messages: { role: "user" | "assistant"; content: string }[]) {
  let failure: AiUnavailable | undefined;
  const signal = AbortSignal.timeout(AI_TIMEOUT_MS);
  const result = streamText({
    model: selectModel(),
    maxRetries: 0,
    abortSignal: signal,
    instructions: `${SYSTEM_PROMPT_PREFIX}${JSON.stringify(catCareData, null, 2)}`,
    messages,
    onError: ({ error }) => {
      failure = requestFailed(error);
    },
  });
  const reader = result.textStream[Symbol.asyncIterator]();
  async function read() {
    const next = await reader.next().catch((error: unknown) => {
      throw requestFailed(error);
    });
    if (failure) throw failure;
    if (signal.aborted) throw requestFailed(signal.reason);
    return next;
  }
  const first = await read();

  return (async function* () {
    for (let next = first; !next.done; next = await read()) yield next.value;
  })();
}
