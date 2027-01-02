import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import * as repo from "./repository.js";
import { countAiUsage } from "./testing.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const sentryEvents = vi.hoisted(() => [] as unknown[]);
vi.mock("@sentry/node", () => ({
  init: () => {},
  captureEvent: (event: unknown) => sentryEvents.push(event),
  flush: async () => true,
}));

const BASE = "/api/v1/cat-care/cats";
const original = { ...env };
let cookie = "";
let catId = "";
let playerId = "";
let aiHeaders: Headers[] = [];
let aiHangs = false;
let beforeAiListens = () => {};
let afterAiListens = () => {};
let aiBodies: string[] = [];
let aiText: string | null = null;

const googleReply = (text: string) => ({ candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] });

function failWhenAborted(signal: AbortSignal, fail: (reason: unknown) => void) {
  if (signal.aborted) fail(signal.reason);
  else signal.addEventListener("abort", () => fail(signal.reason));
}

beforeAll(async () => {
  ({ cookie, playerId } = await newCatCarePlayer());
  const res = await app.request(BASE, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "AI 測試貓" }),
  });
  catId = ((await res.json()) as CatResponse).id;
});

beforeEach(() => {
  aiBodies = [];
  aiText = null;
  aiHeaders = [];
  aiHangs = false;
  beforeAiListens = () => {};
  afterAiListens = () => {};
  sentryEvents.length = 0;
  Object.assign(env, { AI_PROVIDER: "google", AI_GOOGLE_MODEL: "gemini-test", GOOGLE_GENERATIVE_AI_API_KEY: "test-key" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const body = await request.text();
      aiBodies.push(body);
      aiHeaders.push(request.headers);
      if (aiHangs) {
        beforeAiListens();
        const hung = new Promise<Response>((_, reject) => failWhenAborted(request.signal, reject));
        afterAiListens();
        return hung;
      }
      if (aiText === null) return Response.json({ error: { message: `stubbed failure ${body}` } }, { status: 500 });
      if (request.url.includes("streamGenerateContent")) {
        return new Response(`data: ${JSON.stringify(googleReply(aiText))}\n\n`, { headers: { "content-type": "text/event-stream" } });
      }
      return Response.json(googleReply(aiText));
    }),
  );
});

afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await cleanupCatCarePlayers();
});

async function upload() {
  const form = new FormData();
  form.set("photo", new File([new Uint8Array([1, 2, 3])], "report.jpg", { type: "image/jpeg" }));
  return app.request(`${BASE}/${catId}/bloodwork-records/recognize`, { method: "POST", headers: { cookie }, body: form });
}

async function finishedJob(jobId: string) {
  return vi.waitFor(async () => {
    const res = await app.request(`${BASE}/${catId}/bloodwork-jobs/${jobId}`, { headers: { cookie } });
    const job = (await res.json()) as { status: string; bloodworkRecordId: string | null };
    expect(job.status).not.toBe("processing");
    return job;
  });
}

const FIELDS = "glu crea bun bunCrea tp alb glob albGlob alt alkp fpl na k naK cl osmCalc tt4 wbc lym mono gran lymPercent monPercent graPercent hgb hct rbc mcv mch mchc rdwPercent rdwa plt mpv".split(" ");

describe("照片辨識", () => {
  it("回 202,辨識完產生 34 欄位的驗血草稿", async () => {
    const values = Object.fromEntries(FIELDS.map((field, index) => [field, index === 0 ? null : index]));
    aiText = JSON.stringify(values);
    const res = await upload();
    expect(res.status).toBe(202);
    const job = await finishedJob(((await res.json()) as { jobId: string }).jobId);
    expect(job.status).toBe("success");
    const list = await app.request(`${BASE}/${catId}/bloodwork-records`, { headers: { cookie } });
    const record = ((await list.json()) as Record<string, unknown>[]).find((row) => row.id === job.bloodworkRecordId);
    expect(FIELDS).toHaveLength(34);
    expect(record).toMatchObject({ ...values, status: "draft" });
    const schema = JSON.parse(aiBodies[0]!).generationConfig as Record<string, { properties: Record<string, unknown> }>;
    const properties = (schema.responseSchema ?? schema.responseJsonSchema)!.properties;
    for (const field of FIELDS) expect(properties[field]).toEqual({ type: ["number", "null"] });
  });

  it.each([null, "not json"])("AI 失敗或格式不對時作業失敗、沒有草稿(%s)", async (text) => {
    aiText = text;
    const res = await upload();
    const job = await finishedJob(((await res.json()) as { jobId: string }).jobId);
    expect(job).toEqual({ status: "failed", bloodworkRecordId: null });
  });

  it("google 少金鑰時回 ai_unavailable", async () => {
    env.GOOGLE_GENERATIVE_AI_API_KEY = undefined;
    const res = await upload();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "ai_unavailable" });
  });
});

describe("聊天", () => {
  async function newConversation() {
    const res = await app.request(`${BASE}/${catId}/conversations`, { method: "POST", headers: { cookie } });
    return `${BASE}/${catId}/conversations/${((await res.json()) as { id: string }).id}/messages`;
  }

  const send = (url: string) =>
    app.request(url, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ content: "今天好嗎" }) });

  async function storedContents(url: string) {
    const res = await app.request(url, { headers: { cookie } });
    return ((await res.json()) as { content: string }[]).map((row) => row.content);
  }

  it("中途取消讀取,完整回覆仍存下來", async () => {
    aiText = "很好喔";
    const url = await newConversation();
    const res = await send(url);
    expect(res.status).toBe(200);
    await res.body!.cancel();
    await vi.waitFor(async () => expect(await storedContents(url)).toEqual(["今天好嗎", "很好喔"]));
  });

  it("AI 失敗回 502", async () => {
    const res = await send(await newConversation());
    expect(res.status).toBe(502);
  });
});

async function post(path: string, body: unknown) {
  return app.request(`${BASE}/${catId}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify(body),
  });
}

async function newRecordId(glu: number) {
  const res = await post("/bloodwork-records", { recordedAt: "2026-01-02T00:00:00.000Z", glu });
  return ((await res.json()) as { id: string }).id;
}

describe("健康建議", () => {
  it("帶多筆驗血,結果存下來,再看不重新呼叫 AI", async () => {
    const ids = [await newRecordId(111), await newRecordId(222)];
    const advice = { abnormalFindings: ["GLU 偏高"], possibleCauses: [], recommendedActions: ["回診"] };
    aiText = JSON.stringify(advice);
    const res = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: ids });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ advice, bloodworkRecordIds: ids });
    const history = await app.request(`${BASE}/${catId}/bloodwork-records/${ids[0]}/health-advice`, { headers: { cookie } });
    expect(await history.json()).toMatchObject([{ advice }]);
    expect(aiBodies).toHaveLength(1);
  });

  it("健康建議可以選 5 筆,6 筆回 400 且不呼叫 AI、不算次數", async () => {
    const id = await newRecordId(1);
    aiText = JSON.stringify({ abnormalFindings: [], possibleCauses: [], recommendedActions: [] });
    const usedBefore = await countAiUsage(playerId);
    const rejected = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: Array(6).fill(id) });
    expect(rejected.status).toBe(400);
    expect(aiBodies).toHaveLength(0);
    expect(await countAiUsage(playerId)).toBe(usedBefore);
    const ids = await Promise.all([1, 2, 3, 4, 5].map((value) => newRecordId(value)));
    const accepted = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: ids });
    expect(accepted.status).toBe(200);
    expect(await countAiUsage(playerId)).toBe(usedBefore + 1);
  });

  it("以前用 6 筆產生的健康建議讀得到", async () => {
    const ids = await Promise.all([1, 2, 3, 4, 5, 6].map((value) => newRecordId(value)));
    const advice = { abnormalFindings: ["舊建議"], possibleCauses: [], recommendedActions: [] };
    await repo.createHealthAdvice({ requestedBy: playerId, advice, bloodworkRecordIds: ids });
    const history = await app.request(`${BASE}/${catId}/bloodwork-records/${ids[5]}/health-advice`, { headers: { cookie } });
    expect(history.status).toBe(200);
    expect(await history.json()).toMatchObject([{ advice, bloodworkRecordIds: ids }]);
  });

  it("AI 失敗時執行紀錄沒有驗血數值", async () => {
    const id = await newRecordId(987654);
    const res = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [id] });
    expect(res.status).toBe(502);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("AI request failed");
    expect(logged).not.toContain("987654");
  });
});

const errorLog = () => JSON.stringify(vi.mocked(console.error).mock.calls);

async function newConversationPath() {
  const res = await post("/conversations", {});
  return `/conversations/${((await res.json()) as { id: string }).id}/messages`;
}

describe("逾時與中斷", () => {
  it.each(["開始聽之前", "開始聽之後"])("AI 逾時在假的 AI %s到,作業變成失敗、沒有草稿", async (arrival) => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const expire = () => controller.abort(new DOMException("timed out", "TimeoutError"));
    if (arrival === "開始聽之前") beforeAiListens = expire;
    else afterAiListens = expire;
    aiHangs = true;
    const res = await upload();
    const job = await finishedJob(((await res.json()) as { jobId: string }).jobId);
    expect(job).toEqual({ status: "failed", bloodworkRecordId: null });
    expect(timeout).toHaveBeenCalledWith(240_000);
  });

  it("處理中就中斷的作業,超過 330 秒再查會變成失敗", async () => {
    const jobId = await repo.createBloodworkJob(catId, playerId);
    const read = async () => (await app.request(`${BASE}/${catId}/bloodwork-jobs/${jobId}`, { headers: { cookie } })).json();
    expect(await read()).toMatchObject({ status: "processing" });
    const clock = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 331_000);
    expect(await read()).toEqual({ status: "failed", bloodworkRecordId: null });
    clock.mockRestore();
    expect(await read()).toEqual({ status: "failed", bloodworkRecordId: null });
  });

  it("查作業時 catId 不是 uuid 回 404", async () => {
    const res = await app.request(`${BASE}/not-a-uuid/bloodwork-jobs/${randomUUID()}`, { headers: { cookie } });
    expect(res.status).toBe(404);
  });
});

describe("聊天逾時", () => {
  it("第一段之前逾時回 502", async () => {
    const path = await newConversationPath();
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => realTimeout(200));
    aiHangs = true;
    const res = await post(path, { content: "嗨" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "ai_unavailable" });
  });

  it("第一段之後逾時,串流失敗且不存半句回覆", async () => {
    const path = await newConversationPath();
    const timeout = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout.signal);
    vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
      const { signal } = new Request(input, init);
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify(googleReply("半句"))}\n\n`));
          failWhenAborted(signal, (reason) => controller.error(reason));
        },
      });
      return new Response(body, { headers: { "content-type": "text/event-stream" } });
    });
    const res = await post(path, { content: "嗨" });
    timeout.abort(new DOMException("timed out", "TimeoutError"));
    await expect(res.text()).rejects.toThrow("AI request failed");
    await vi.waitFor(() => expect(errorLog()).toContain("AI request failed"));
    const list = await app.request(`${BASE}/${catId}${path}`, { headers: { cookie } });
    expect(((await list.json()) as { content: string }[]).map((row) => row.content)).toEqual(["嗨"]);
  });
});

describe("聊天內容與分段", () => {
  it("送給 AI 的內容只有這隻貓的資料", async () => {
    const other = await app.request(BASE, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ name: "別隻貓的名字", notes: "別隻貓的備註" }),
    });
    const otherId = ((await other.json()) as CatResponse).id;
    await app.request(`${BASE}/${otherId}/bloodwork-records`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ recordedAt: "2026-01-02T00:00:00.000Z", glu: 313131 }),
    });
    const otherFeeding = await app.request(`${BASE}/${otherId}/feeding-records`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ recordedAt: "2026-01-02T00:00:00.000Z", food: "dry", grams: 7171 }),
    });
    expect(otherFeeding.status).toBe(201);
    await newRecordId(424242);
    aiText = "好";
    const res = await post(await newConversationPath(), { content: "今天好嗎" });
    await res.text();
    expect(aiBodies[0]).toContain("AI 測試貓");
    expect(aiBodies[0]).toContain("424242");
    for (const foreign of ["別隻貓的名字", "別隻貓的備註", "313131", "7171"]) expect(aiBodies[0]).not.toContain(foreign);
  });

  it("送給 AI 的內容有餵食紀錄,沒有記錄者", async () => {
    const created = await post("/feeding-records", { recordedAt: "2026-01-02T00:00:00.000Z", food: "dry", grams: 4321 });
    expect(created.status).toBe(201);
    aiText = "好";
    const res = await post(await newConversationPath(), { content: "今天好嗎" });
    await res.text();
    expect(aiBodies[0]).toContain("feedingRecords");
    expect(aiBodies[0]).toContain("4321");
    expect(aiBodies[0]).not.toContain("recordedBy");
  });

  it("系統提示詞列出餵食,並說明餵食記的是給的量", async () => {
    aiText = "好";
    const res = await post(await newConversationPath(), { content: "今天好嗎" });
    await res.text();
    const { systemInstruction } = JSON.parse(aiBodies[0]!) as { systemInstruction: { parts: { text: string }[] } };
    const prompt = systemInstruction.parts.map((part) => part.text).join("");
    const [instructions] = prompt.split("這隻貓目前的全部 cat-care 資料(JSON):");
    expect(instructions).toMatch(/\([^)]*餵食[^)]*\)/);
    expect(instructions).toContain("餵食紀錄記的是給了多少,不是吃了多少");
  });

  it("回覆一段一段出來", async () => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    const encoder = new TextEncoder();
    const event = (text: string) => encoder.encode(`data: ${JSON.stringify(googleReply(text))}\n\n`);
    const path = await newConversationPath();
    vi.stubGlobal("fetch", async () => {
      const body = new ReadableStream({
        async start(controller) {
          controller.enqueue(event("第一段"));
          await released;
          controller.enqueue(event("第二段"));
          controller.close();
        },
      });
      return new Response(body, { headers: { "content-type": "text/event-stream" } });
    });
    const res = await post(path, { content: "嗨" });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    expect((await reader.read()).value).toBe("第一段");
    release();
    expect((await reader.read()).value).toBe("第二段");
    expect((await reader.read()).done).toBe(true);
  });
});

describe("入口與設定", () => {
  it("沒設入口時走 gateway 的預設模型", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "gateway-test-key");
    Object.assign(env, { AI_PROVIDER: undefined, AI_GATEWAY_MODEL: undefined });
    const res = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [await newRecordId(1)] });
    expect(res.status).toBe(502);
    expect([...aiHeaders[0]!.values()]).toContain("google/gemini-2.5-flash");
  });

  it.each(["GOOGLE_GENERATIVE_AI_API_KEY", "AI_GOOGLE_MODEL"] as const)("google 少 %s 時三種功能回 ai_unavailable,其他功能照常", async (name) => {
    const id = await newRecordId(1);
    const chat = await newConversationPath();
    env[name] = undefined;
    const responses = [
      await upload(),
      await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [id] }),
      await post(chat, { content: "嗨" }),
    ];
    for (const res of responses) {
      expect(res.status).toBe(502);
      expect(await res.json()).toEqual({ error: "ai_unavailable" });
    }
    expect(aiBodies).toHaveLength(0);
    const list = await app.request(`${BASE}/${catId}/bloodwork-records`, { headers: { cookie } });
    expect(list.status).toBe(200);
  });
});

describe("錯誤紀錄不含使用者資料", () => {
  it("送到 Sentry 與執行紀錄的內容沒有照片、驗血數值、聊天內容", async () => {
    env.SENTRY_DSN = "http://key@127.0.0.1:9/1";
    const id = await newRecordId(987654);
    const form = new FormData();
    form.set("photo", new File(["PHOTO-SECRET"], "report.jpg", { type: "image/jpeg" }));
    const uploaded = await app.request(`${BASE}/${catId}/bloodwork-records/recognize`, { method: "POST", headers: { cookie }, body: form });
    await finishedJob(((await uploaded.json()) as { jobId: string }).jobId);
    await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [id] });
    await post(await newConversationPath(), { content: "CHAT-SECRET" });
    await vi.waitFor(() => expect(sentryEvents).toHaveLength(3));
    const sent = JSON.stringify(sentryEvents) + errorLog();
    for (const secret of ["PHOTO-SECRET", Buffer.from("PHOTO-SECRET").toString("base64"), "987654", "CHAT-SECRET"]) {
      expect(sent).not.toContain(secret);
    }
  });

  it("資料庫錯誤的執行紀錄沒有當次的值,有錯誤代碼、表名、程式位置", async () => {
    const id = await newRecordId(1);
    aiText = JSON.stringify({ abnormalFindings: ["owner@secret.example"], possibleCauses: ["備註秘密"], recommendedActions: [] });
    const create = repo.createHealthAdvice;
    vi.spyOn(repo, "createHealthAdvice").mockImplementationOnce((input) => create({ ...input, requestedBy: randomUUID() }));
    const res = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [id] });
    expect(res.status).toBe(500);
    const logged = errorLog();
    for (const secret of ["owner@secret.example", "備註秘密"]) expect(logged).not.toContain(secret);
    expect(logged).toContain("23503");
    expect(logged).toContain("health_advice");
    expect(logged).toMatch(/repository\.ts[^}]*lineno[^0-9]+\d+/);
  });
});
