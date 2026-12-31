import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import * as repo from "./repository.js";
import { addCatMember } from "./testing.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

vi.mock("@sentry/node", () => ({ init: () => {}, captureEvent: () => {}, flush: async () => true }));

const BASE = "/api/v1/cat-care/cats";
const original = { ...env };
const fields = "glu crea bun bunCrea tp alb glob albGlob alt alkp fpl na k naK cl osmCalc tt4 wbc lym mono gran lymPercent monPercent graPercent hgb hct rbc mcv mch mchc rdwPercent rdwa plt mpv".split(" ");
const answer = JSON.stringify({ ...Object.fromEntries(fields.map((field) => [field, null])), abnormalFindings: [], possibleCauses: [], recommendedActions: [] });
let mode: "ok" | "error" | "timeout" = "ok";
let aiCalls = 0;

beforeEach(() => {
  mode = "ok";
  aiCalls = 0;
  Object.assign(env, { AI_PROVIDER: "google", AI_GOOGLE_MODEL: "gemini-test", GOOGLE_GENERATIVE_AI_API_KEY: "test-key" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    aiCalls += 1;
    if (mode === "timeout") {
      return new Promise<Response>((_, reject) => {
        if (request.signal.aborted) reject(request.signal.reason);
        request.signal.addEventListener("abort", () => reject(request.signal.reason));
      });
    }
    if (mode === "error") return Response.json({ error: { message: "stubbed" } }, { status: 500 });
    const reply = { candidates: [{ content: { role: "model", parts: [{ text: answer }] }, finishReason: "STOP" }] };
    if (request.url.includes("streamGenerateContent")) {
      return new Response(`data: ${JSON.stringify(reply)}\n\n`, { headers: { "content-type": "text/event-stream" } });
    }
    return Response.json(reply);
  }));
});

afterEach(() => {
  Object.assign(env, original);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await cleanupCatCarePlayers();
});

async function post(cookie: string, path: string, body?: object | FormData) {
  const isForm = body instanceof FormData;
  return app.request(`${BASE}${path}`, {
    method: "POST",
    headers: isForm ? { cookie } : { cookie, "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body ?? {}),
  });
}

async function newCat(cookie: string) {
  const cat = (await (await post(cookie, "", { name: "上限測試貓" })).json()) as CatResponse;
  const record = (await (await post(cookie, `/${cat.id}/bloodwork-records`, { recordedAt: new Date().toISOString(), glu: 1 })).json()) as { id: string };
  const conversation = (await (await post(cookie, `/${cat.id}/conversations`)).json()) as { id: string };
  return { catId: cat.id, recordId: record.id, conversationId: conversation.id };
}

async function setup() {
  const { cookie, playerId } = await newCatCarePlayer();
  return { cookie, playerId, ...(await newCat(cookie)) };
}

type Fixture = Awaited<ReturnType<typeof setup>>;

async function recognize(f: Fixture) {
  const form = new FormData();
  form.set("photo", new File([new Uint8Array([1])], "report.jpg", { type: "image/jpeg" }));
  const res = await post(f.cookie, `/${f.catId}/bloodwork-records/recognize`, form);
  if (res.status === 202) {
    const { jobId } = (await res.clone().json()) as { jobId: string };
    await vi.waitFor(async () => {
      const job = await app.request(`${BASE}/${f.catId}/bloodwork-jobs/${jobId}`, { headers: { cookie: f.cookie } });
      expect(((await job.json()) as { status: string }).status).not.toBe("processing");
    });
  }
  return res;
}

const askAdvice = (f: Fixture) => post(f.cookie, `/${f.catId}/bloodwork-records/health-advice`, { bloodworkRecordIds: [f.recordId] });

async function chat(f: Fixture) {
  const res = await post(f.cookie, `/${f.catId}/conversations/${f.conversationId}/messages`, { content: "嗨" });
  await res.clone().text().catch(() => "");
  return res;
}

const features = [
  { name: "辨識", run: recognize, limit: 3, ok: 202 },
  { name: "健康建議", run: askAdvice, limit: 5, ok: 200 },
  { name: "聊天", run: chat, limit: 30, ok: 200 },
];

async function exhaust(f: Fixture, feature: (typeof features)[number], times = feature.limit) {
  for (let i = 0; i < times; i++) expect((await feature.run(f)).status).toBe(feature.ok);
}

describe("AI 每日上限", () => {
  it.each(features)("$name 用到上限後拒絕且不呼叫 AI,另外兩種照常", async (feature) => {
    const f = await setup();
    await exhaust(f, feature);
    const calls = aiCalls;
    const res = await feature.run(f);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "ai_daily_limit" });
    expect(aiCalls).toBe(calls);
    for (const other of features.filter((item) => item !== feature)) expect((await other.run(f)).status).toBe(other.ok);
  });

  it("兩位照護者各算各的,同一人的兩隻貓加起來算", async () => {
    const f = await setup();
    const second = { ...f, ...(await newCat(f.cookie)) };
    await exhaust(f, features[1]!, 3);
    await exhaust(second, features[1]!, 2);
    expect((await askAdvice(second)).status).toBe(429);
    const other = await newCatCarePlayer();
    await addCatMember(f.catId, other.playerId);
    expect((await askAdvice({ ...f, cookie: other.cookie })).status).toBe(200);
  });

  it("台灣時間 23:59 用完,00:00 之後可以再用", async () => {
    const f = await setup();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-01T15:59:00Z"));
    await exhaust(f, features[1]!);
    expect((await askAdvice(f)).status).toBe(429);
    vi.setSystemTime(new Date("2026-03-01T16:00:00Z"));
    expect((await askAdvice(f)).status).toBe(200);
  });

  it.each(features)("$name 的 AI 出錯和逾時不算次數", async (feature) => {
    const f = await setup();
    mode = "error";
    await feature.run(f);
    mode = "timeout";
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), 10);
      return controller.signal;
    });
    await feature.run(f);
    vi.mocked(AbortSignal.timeout).mockRestore();
    mode = "ok";
    await exhaust(f, feature);
    expect((await feature.run(f)).status).toBe(429);
  });

  it.each(features)("$name 只剩 1 次時同時送出只有 1 個成功", async (feature) => {
    const f = await setup();
    await exhaust(f, feature, feature.limit - 1);
    const results = await Promise.all(Array.from({ length: 5 }, () => feature.run(f)));
    expect(results.map((res) => res.status).sort()).toEqual([feature.ok, 429, 429, 429, 429]);
  });

  it("呼叫 AI 前建立辨識工作失敗不占次數", async () => {
    const f = await setup();
    vi.spyOn(repo, "createBloodworkJob").mockRejectedValueOnce(new Error("db down"));
    expect((await recognize(f)).status).toBe(500);
    await exhaust(f, features[0]!);
  });

  it("AI 回覆成功後存訊息失敗,次數照算", async () => {
    const f = await setup();
    const createMessage = repo.createMessage;
    const spy = vi.spyOn(repo, "createMessage").mockImplementation((input) =>
      input.role === "assistant" ? Promise.reject(new Error("db down")) : createMessage(input),
    );
    expect((await chat(f)).status).toBe(200);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    spy.mockRestore();
    await exhaust(f, features[2]!, 29);
    expect((await chat(f)).status).toBe(429);
  });

  it.each(features)("$name 照使用者算:兩隻貓加起來,另一位照護者另計", async (feature) => {
    const f = await setup();
    const second = { ...f, ...(await newCat(f.cookie)) };
    await exhaust(f, feature, feature.limit - 1);
    await exhaust(second, feature, 1);
    expect((await feature.run(second)).status).toBe(429);
    const other = await newCatCarePlayer();
    await addCatMember(f.catId, other.playerId);
    expect((await feature.run({ ...f, cookie: other.cookie })).status).toBe(feature.ok);
  });

  it("刪掉驗血紀錄或貓(聊天跟著貓刪掉),次數沒有還回來", async () => {
    const f = await setup();
    for (const feature of features) await exhaust(f, feature);
    for (const path of [`/bloodwork-records/${f.recordId}`, ""]) {
      const res = await app.request(`${BASE}/${f.catId}${path}`, { method: "DELETE", headers: { cookie: f.cookie } });
      expect(res.ok).toBe(true);
    }
    const next = { ...f, ...(await newCat(f.cookie)) };
    for (const feature of features) expect((await feature.run(next)).status).toBe(429);
  });

  it("到上限後手動輸入、確認草稿、看以前的聊天和健康建議照常", async () => {
    const f = await setup();
    for (const feature of features) await exhaust(f, feature);
    const get = (path: string) => app.request(`${BASE}/${f.catId}${path}`, { headers: { cookie: f.cookie } });

    const manual = await post(f.cookie, `/${f.catId}/bloodwork-records`, { recordedAt: new Date().toISOString(), glu: 2 });
    expect(manual.ok).toBe(true);

    const records = (await (await get("/bloodwork-records")).json()) as { id: string; status: string }[];
    const draft = records.find((record) => record.status === "draft")!;
    const confirmed = await app.request(`${BASE}/${f.catId}/bloodwork-records/${draft.id}`, {
      method: "PATCH",
      headers: { cookie: f.cookie, "content-type": "application/json" },
      body: JSON.stringify({ status: "confirmed" }),
    });
    expect(confirmed.status).toBe(200);

    const messages = await get(`/conversations/${f.conversationId}/messages`);
    expect(messages.status).toBe(200);
    expect(((await messages.json()) as unknown[]).length).toBeGreaterThanOrEqual(30);

    const advice = await get(`/bloodwork-records/${f.recordId}/health-advice`);
    expect(advice.status).toBe(200);
    expect((await advice.json()) as unknown[]).toHaveLength(5);
  });
});
