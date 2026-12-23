import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const BASE = "/api/v1/cat-care/cats";
const original = { ...env };
let cookie = "";
let catId = "";
let aiBodies: string[] = [];
let aiText: string | null = null;

const googleReply = (text: string) => ({ candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] });

beforeAll(async () => {
  cookie = (await newCatCarePlayer()).cookie;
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
  Object.assign(env, { AI_PROVIDER: "google", AI_GOOGLE_MODEL: "gemini-test", GOOGLE_GENERATIVE_AI_API_KEY: "test-key" });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      aiBodies.push(await request.text());
      if (aiText === null) return Response.json({ error: { message: "stubbed failure" } }, { status: 500 });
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

  it("AI 失敗時執行紀錄沒有驗血數值", async () => {
    const id = await newRecordId(987654);
    const res = await post("/bloodwork-records/health-advice", { bloodworkRecordIds: [id] });
    expect(res.status).toBe(502);
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
    expect(logged).toContain("AI request failed");
    expect(logged).not.toContain("987654");
  });
});
