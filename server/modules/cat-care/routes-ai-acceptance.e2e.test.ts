import { readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const sentryEvents = vi.hoisted(() => [] as unknown[]);
vi.mock("@sentry/node", () => ({
  init: () => {},
  captureEvent: (event: unknown) => sentryEvents.push(event),
  flush: async () => true,
}));

const BASE = "/api/v1/cat-care/cats";
const FIELDS = "glu crea bun bunCrea tp alb glob albGlob alt alkp fpl na k naK cl osmCalc tt4 wbc lym mono gran lymPercent monPercent graPercent hgb hct rbc mcv mch mchc rdwPercent rdwa plt mpv".split(" ");
const VALUES = Object.fromEntries(FIELDS.map((field, index) => [field, index + 0.5]));
const ADVICE = { abnormalFindings: ["CREA 偏高"], possibleCauses: ["脫水"], recommendedActions: ["回診"] };
const original = { ...env };
const encoder = new TextEncoder();
let cookie = "";
let calls: { url: string; headers: Headers; body: string }[] = [];

const googleReply = (text: string) => ({ candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] });
const event = (text: string) => encoder.encode(`data: ${JSON.stringify(googleReply(text))}\n\n`);
const sse = (body: BodyInit) => new Response(body, { headers: { "content-type": "text/event-stream" } });

function stubAi(respond: (request: Request) => Response | Promise<Response>) {
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    calls.push({ url: request.url, headers: request.headers, body: await request.clone().text() });
    return respond(request);
  });
}

const answer = (text: string) => (request: Request) =>
  request.url.includes("streamGenerateContent") ? sse(`data: ${JSON.stringify(googleReply(text))}\n\n`) : Response.json(googleReply(text));

const send = (path: string, body: unknown) =>
  app.request(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify(body) });

const read = async <T>(path: string) => (await app.request(`${BASE}${path}`, { headers: { cookie } })).json() as Promise<T>;

async function newCat(name: string, notes?: string) {
  return ((await (await send("", { name, notes })).json()) as CatResponse).id;
}

async function newRecord(catId: string, glu: number) {
  return ((await (await send(`/${catId}/bloodwork-records`, { recordedAt: "2026-01-02T00:00:00.000Z", glu })).json()) as { id: string }).id;
}

async function newConversation(catId: string) {
  return ((await (await send(`/${catId}/conversations`, {})).json()) as { id: string }).id;
}

const contents = async (catId: string, conversationId: string) =>
  (await read<{ content: string }[]>(`/${catId}/conversations/${conversationId}/messages`)).map((row) => row.content);

async function upload(catId: string) {
  const form = new FormData();
  form.set("photo", new File([new Uint8Array([1, 2, 3])], "report.jpg", { type: "image/jpeg" }));
  const res = await app.request(`${BASE}/${catId}/bloodwork-records/recognize`, { method: "POST", headers: { cookie }, body: form });
  return { status: res.status, body: (await res.json()) as { jobId: string } };
}

type Job = { status: string; bloodworkRecordId: string | null };
const jobOf = (catId: string, jobId: string) => read<Job>(`/${catId}/bloodwork-jobs/${jobId}`);
const finished = (catId: string, jobId: string) =>
  vi.waitFor(async () => {
    const job = await jobOf(catId, jobId);
    expect(job.status).not.toBe("processing");
    return job;
  });

const records = (catId: string) => read<Record<string, unknown>[]>(`/${catId}/bloodwork-records`);

beforeAll(async () => {
  ({ cookie } = await newCatCarePlayer());
});

beforeEach(() => {
  calls = [];
  sentryEvents.length = 0;
  Object.assign(env, { AI_PROVIDER: "google", AI_GOOGLE_MODEL: "gemini-test", GOOGLE_GENERATIVE_AI_API_KEY: "test-key" });
  vi.spyOn(console, "error").mockImplementation(() => {});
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

describe("驗收 1:照片辨識", () => {
  it("AI 還沒回應就拿到作業編號,辨識完剛好多一筆 34 欄位草稿", async () => {
    const catId = await newCat("驗收貓一");
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    stubAi(async () => {
      await released;
      return Response.json(googleReply(JSON.stringify(VALUES)));
    });
    const { status, body } = await upload(catId);
    expect(status).toBe(202);
    expect(await jobOf(catId, body.jobId)).toEqual({ status: "processing", bloodworkRecordId: null });
    expect(await records(catId)).toHaveLength(0);
    release();
    const job = await finished(catId, body.jobId);
    expect(job.status).toBe("success");
    const list = await records(catId);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ ...VALUES, id: job.bloodworkRecordId, status: "draft" });
  });
});

describe("驗收 2:辨識失敗", () => {
  it.each([
    ["AI 回 500", () => Response.json({ error: { message: "down" } }, { status: 500 })],
    ["不是 JSON", answer("not json")],
    ["缺欄位", answer(JSON.stringify({ glu: 1 }))],
    ["型別錯", answer(JSON.stringify({ ...VALUES, glu: "高" }))],
    ["沒有候選回覆", () => Response.json({ candidates: [] })],
  ])("%s:作業失敗,一筆驗血都沒多", async (_name, respond) => {
    const catId = await newCat("驗收貓二");
    stubAi(respond);
    const { body } = await upload(catId);
    expect(await finished(catId, body.jobId)).toEqual({ status: "failed", bloodworkRecordId: null });
    expect(await records(catId)).toHaveLength(0);
  });
});

describe("驗收 4:健康建議", () => {
  it("帶一筆驗血,存下來,重看兩次都不呼叫 AI;拿別隻貓的紀錄回 404 且不呼叫 AI", async () => {
    const catId = await newCat("驗收貓四");
    const otherId = await newCat("別隻貓");
    const own = await newRecord(catId, 1);
    const foreign = await newRecord(otherId, 2);
    stubAi(answer(JSON.stringify(ADVICE)));
    const res = await send(`/${catId}/bloodwork-records/health-advice`, { bloodworkRecordIds: [own] });
    expect(res.status).toBe(200);
    const saved = await res.json();
    expect(saved).toMatchObject({ advice: ADVICE, bloodworkRecordIds: [own] });
    for (let time = 0; time < 2; time++) expect(await read(`/${catId}/bloodwork-records/${own}/health-advice`)).toEqual([saved]);
    expect(calls).toHaveLength(1);
    const denied = await send(`/${catId}/bloodwork-records/health-advice`, { bloodworkRecordIds: [own, foreign] });
    expect(denied.status).toBe(404);
    expect(calls).toHaveLength(1);
  });
});

describe("驗收 5:聊天中途斷線", () => {
  it("真的 HTTP 連線收到第一段就斷,後面才到的內容也存下來", async () => {
    const catId = await newCat("驗收貓五");
    const conversationId = await newConversation(catId);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    stubAi(() =>
      sse(
        new ReadableStream({
          async start(controller) {
            controller.enqueue(event("第一段"));
            await released;
            controller.enqueue(event("第二段"));
            controller.close();
          },
        }),
      ),
    );
    const server = serve({ fetch: app.fetch, port: 0 });
    try {
      await vi.waitFor(() => expect(server.address()).not.toBeNull());
      const { port } = server.address() as AddressInfo;
      const first = await new Promise<string>((resolve, reject) => {
        const req = httpRequest(
          {
            port,
            method: "POST",
            path: `${BASE}/${catId}/conversations/${conversationId}/messages`,
            headers: { "content-type": "application/json", cookie },
          },
          (res) => {
            res.setEncoding("utf8");
            res.once("data", (chunk: string) => {
              res.on("error", () => {});
              req.destroy();
              resolve(chunk);
            });
          },
        );
        req.on("error", reject);
        req.end(JSON.stringify({ content: "嗨" }));
      });
      expect(first).toBe("第一段");
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(await contents(catId, conversationId)).toEqual(["嗨"]);
      release();
      await vi.waitFor(async () => expect(await contents(catId, conversationId)).toEqual(["嗨", "第一段第二段"]));
    } finally {
      server.close();
    }
  });
});

describe("驗收 6:送給 AI 的聊天內容", () => {
  it("別隻貓的聊天、紀錄、備註都不送;拿別隻貓的對話編號回 404", async () => {
    const catId = await newCat("驗收貓六", "本貓備註");
    const otherId = await newCat("外人貓", "外人備註");
    await send(`/${otherId}/weight-records`, { weightGrams: 7777, notes: "外人體重備註" });
    await send(`/${otherId}/vomit-records`, { vomitType: "hairball", notes: "外人嘔吐備註" });
    await send(`/${catId}/weight-records`, { weightGrams: 4321, notes: "本貓體重備註" });
    const own = await newConversation(catId);
    const foreign = await newConversation(otherId);
    stubAi(answer("好"));
    await (await send(`/${otherId}/conversations/${foreign}/messages`, { content: "外人的聊天" })).text();
    calls = [];
    await (await send(`/${catId}/conversations/${own}/messages`, { content: "本貓的聊天" })).text();
    expect(calls).toHaveLength(1);
    for (const mine of ["本貓備註", "本貓體重備註", "4321", "本貓的聊天"]) expect(calls[0]!.body).toContain(mine);
    for (const theirs of ["外人貓", "外人備註", "7777", "外人體重備註", "外人嘔吐備註", "外人的聊天", otherId])
      expect(calls[0]!.body).not.toContain(theirs);
    const denied = await send(`/${catId}/conversations/${foreign}/messages`, { content: "偷看" });
    expect(denied.status).toBe(404);
    expect((await app.request(`${BASE}/${catId}/conversations/${foreign}/messages`, { headers: { cookie } })).status).toBe(404);
    expect(calls).toHaveLength(1);
  });
});

describe("驗收 7:同一個設定切換三種功能", () => {
  async function runAll() {
    const catId = await newCat("驗收貓七");
    const recordId = await newRecord(catId, 1);
    const conversationId = await newConversation(catId);
    calls = [];
    stubAi(() => Response.json({ error: { message: "down" } }, { status: 500 }));
    const { body } = await upload(catId);
    await finished(catId, body.jobId);
    await send(`/${catId}/bloodwork-records/health-advice`, { bloodworkRecordIds: [recordId] });
    await send(`/${catId}/conversations/${conversationId}/messages`, { content: "嗨" });
    expect(calls).toHaveLength(3);
  }

  it("google 入口:三種功能都用 AI_GOOGLE_MODEL", async () => {
    env.AI_GOOGLE_MODEL = "gemini-switched";
    await runAll();
    for (const call of calls) {
      expect(call.url).toContain("generativelanguage.googleapis.com");
      expect(call.url).toContain("models/gemini-switched:");
      expect(call.headers.get("x-goog-api-key")).toBe("test-key");
    }
  });

  it("gateway 入口:三種功能都用 AI_GATEWAY_MODEL", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "gateway-test-key");
    Object.assign(env, { AI_PROVIDER: "gateway", AI_GATEWAY_MODEL: "vendor/switched" });
    await runAll();
    for (const call of calls) {
      expect(call.url).toContain("ai-gateway.vercel.sh");
      expect([...call.headers.values()]).toContain("vendor/switched");
    }
  });
});

describe("驗收 8、9:資料庫拒絕使用者輸入時", () => {
  const output = () => JSON.stringify([vi.mocked(console.error).mock.calls, sentryEvents]);

  it("貓的備註寫入失敗:紀錄與 Sentry 沒有備註,有錯誤代碼與程式位置", async () => {
    env.SENTRY_DSN = "http://key@127.0.0.1:9/1";
    const res = await send("", { name: "秘密貓名", notes: "秘密備註\u0000" });
    expect(res.status).toBe(500);
    expect(sentryEvents).toHaveLength(1);
    for (const secret of ["秘密貓名", "秘密備註"]) expect(output()).not.toContain(secret);
    expect(output()).toContain("22021");
    expect(output()).toMatch(/repository\.ts/);
  });

  it("聊天內容寫入失敗:紀錄與 Sentry 沒有聊天內容,有錯誤代碼與程式位置", async () => {
    env.SENTRY_DSN = "http://key@127.0.0.1:9/1";
    const catId = await newCat("驗收貓九");
    const conversationId = await newConversation(catId);
    const res = await send(`/${catId}/conversations/${conversationId}/messages`, { content: "秘密聊天\u0000" });
    expect(res.status).toBe(500);
    for (const secret of ["秘密聊天"]) expect(output()).not.toContain(secret);
    expect(output()).toContain("22021");
    expect(output()).toMatch(/repository\.ts/);
  });
});

describe("AI 端點格式對照 parker-api bdc949c", () => {
  type Spec = { paths: Record<string, Record<string, unknown>> } & Record<string, unknown>;
  const expected = JSON.parse(readFileSync(new URL("./parker-api-ai-contract.json", import.meta.url), "utf8")) as Record<string, unknown>;

  function normalize(node: unknown, spec: Spec): unknown {
    if (Array.isArray(node)) return node.map((item) => normalize(item, spec));
    if (!node || typeof node !== "object") return node;
    const object = node as Record<string, unknown>;
    if (typeof object.$ref === "string") {
      const target = object.$ref.slice(2).split("/").reduce<unknown>((parent, key) => (parent as Record<string, unknown>)[key], spec);
      return normalize(target, spec);
    }
    const ignored = (key: string) =>
      key === "tags" || key === "security" || ((key === "description" || key === "summary") && typeof object[key] !== "object");
    return Object.fromEntries(Object.keys(object).filter((key) => !ignored(key)).map((key) => [key, normalize(object[key], spec)]));
  }

  it("共 8 支", () => {
    expect(Object.keys(expected)).toHaveLength(8);
  });

  it.each(Object.keys(expected))("%s 的參數、請求、回應相同(403、429 除外)", async (key) => {
    const spec = (await (await app.request("/openapi.json")).json()) as Spec;
    const [method, path] = key.split(" ") as [string, string];
    const actual = normalize(spec.paths[path]?.[method.toLowerCase()], spec) as { responses: Record<string, unknown> };
    delete actual.responses["429"];
    expect(actual).toEqual(expected[key]);
  });
});
