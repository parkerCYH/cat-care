import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../app.js";
import { env } from "../../shared/env.js";
import * as repo from "./repository.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

vi.mock("@sentry/node", () => ({ init: () => {}, captureEvent: () => {}, flush: async () => true }));

const BASE = "/api/v1/cat-care/cats";
const original = { ...env };
const atLimit = "貓".repeat(2000);
const overLimit = "貓".repeat(2001);
const fetchAi = vi.fn(async () => {
  const reply = { candidates: [{ content: { role: "model", parts: [{ text: "好" }] }, finishReason: "STOP" }] };
  return new Response(`data: ${JSON.stringify(reply)}\n\n`, { headers: { "content-type": "text/event-stream" } });
});

beforeEach(() => {
  fetchAi.mockClear();
  Object.assign(env, { AI_PROVIDER: "google", AI_GOOGLE_MODEL: "gemini-test", GOOGLE_GENERATIVE_AI_API_KEY: "test-key" });
  vi.stubGlobal("fetch", fetchAi);
});

afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await cleanupCatCarePlayers();
});

function send(cookie: string, method: string, path: string, body?: object) {
  return app.request(`${BASE}${path}`, {
    method,
    headers: { cookie, "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
}

async function setup() {
  const { cookie, playerId } = await newCatCarePlayer();
  const { id: catId } = (await (await send(cookie, "POST", "", { name: "字數貓" })).json()) as { id: string };
  return { cookie, playerId, catId };
}

describe("聊天字數上限", () => {
  it("2,000 字可以送,2,001 字回 400,不呼叫 AI、不存訊息、不算次數", async () => {
    const { cookie, catId } = await setup();
    const { id } = (await (await send(cookie, "POST", `/${catId}/conversations`)).json()) as { id: string };
    const reserve = vi.spyOn(repo, "reserveAiUsage");

    const rejected = await send(cookie, "POST", `/${catId}/conversations/${id}/messages`, { content: overLimit });
    expect(rejected.status).toBe(400);
    expect(fetchAi).not.toHaveBeenCalled();
    expect(await repo.listMessagesForConversation(id)).toHaveLength(0);
    expect(reserve).not.toHaveBeenCalled();

    const accepted = await send(cookie, "POST", `/${catId}/conversations/${id}/messages`, { content: atLimit });
    expect(accepted.status).toBe(200);
    await accepted.text();
    expect(reserve).toHaveBeenCalledTimes(1);
    await vi.waitFor(async () => expect(await repo.listMessagesForConversation(id)).toHaveLength(2));
  });
});

const resources = [
  { name: "排便", path: "bowel-movements", body: {}, longen: (id: string) => repo.updateBowelMovement(id, { notes: overLimit }), other: { isAbnormal: true } },
  { name: "嘔吐", path: "vomit-records", body: { vomitType: "hairball" }, longen: (id: string) => repo.updateVomitRecord(id, { notes: overLimit }), other: { vomitType: "hairball" } },
  { name: "點滴", path: "fluid-injections", body: { site: "nape", volumeMl: 10, fluidType: "lactatedRingers" }, longen: (id: string) => repo.updateFluidInjection(id, { notes: overLimit }), other: { volumeMl: 20 } },
  { name: "體重", path: "weight-records", body: { weightGrams: 4000 }, longen: (id: string) => repo.updateWeightRecord(id, { notes: overLimit }), other: { weightGrams: 4100 } },
];

describe.each(resources)("$name 備註字數上限", ({ path, body, longen, other }) => {
  it("新增與編輯 2,000 字可存、2,001 字回 400;已超過的讀得到全文,只改別欄可存", async () => {
    const { cookie, catId } = await setup();
    const base = `/${catId}/${path}`;

    expect((await send(cookie, "POST", base, { ...body, notes: overLimit })).status).toBe(400);
    const created = await send(cookie, "POST", base, { ...body, notes: atLimit });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };

    expect((await send(cookie, "PATCH", `${base}/${id}`, { notes: overLimit })).status).toBe(400);
    expect((await send(cookie, "PATCH", `${base}/${id}`, { notes: atLimit })).status).toBe(200);

    await longen(id);
    const listed = (await (await send(cookie, "GET", base)).json()) as { notes: string }[];
    expect(listed[0]!.notes).toBe(overLimit);
    const patched = await send(cookie, "PATCH", `${base}/${id}`, other);
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { notes: string }).notes).toBe(overLimit);
  });
});

describe("貓咪資料備註字數上限", () => {
  it("新增與編輯 2,000 字可存、2,001 字回 400;已超過的讀得到全文,只改別欄可存", async () => {
    const { cookie, catId } = await setup();

    expect((await send(cookie, "POST", "", { name: "長", notes: overLimit })).status).toBe(400);
    expect((await send(cookie, "POST", "", { name: "剛好", notes: atLimit })).status).toBe(201);
    expect((await send(cookie, "PATCH", `/${catId}`, { notes: overLimit })).status).toBe(400);
    expect((await send(cookie, "PATCH", `/${catId}`, { notes: atLimit })).status).toBe(200);

    await repo.updateCat(catId, { notes: overLimit });
    const patched = await send(cookie, "PATCH", `/${catId}`, { name: "改名" });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { notes: string }).notes).toBe(overLimit);
  });
});

const shortAt = "貓".repeat(100);
const shortOver = "貓".repeat(101);
const vomitBody = { vomitType: "other", vomitTypeOther: "x" };
const fluidBody = { site: "other", siteOther: "x", volumeMl: 10, fluidType: "other", fluidTypeOther: "x" };
const shortFields = [
  { field: "vomitTypeOther", path: "vomit-records", body: vomitBody, longen: (id: string) => repo.updateVomitRecord(id, { vomitTypeOther: shortOver }), other: { notes: "改" } },
  { field: "siteOther", path: "fluid-injections", body: fluidBody, longen: (id: string) => repo.updateFluidInjection(id, { siteOther: shortOver }), other: { volumeMl: 20 } },
  { field: "fluidTypeOther", path: "fluid-injections", body: fluidBody, longen: (id: string) => repo.updateFluidInjection(id, { fluidTypeOther: shortOver }), other: { volumeMl: 20 } },
];

describe.each(shortFields)("$field 字數上限", ({ field, path, body, longen, other }) => {
  it("新增與編輯 100 字可存、101 字回 400;已超過的讀得到全文,只改別欄可存", async () => {
    const { cookie, catId } = await setup();
    const base = `/${catId}/${path}`;

    expect((await send(cookie, "POST", base, { ...body, [field]: shortOver })).status).toBe(400);
    const created = await send(cookie, "POST", base, { ...body, [field]: shortAt });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };

    expect((await send(cookie, "PATCH", `${base}/${id}`, { [field]: shortOver })).status).toBe(400);
    expect((await send(cookie, "PATCH", `${base}/${id}`, { [field]: shortAt })).status).toBe(200);

    await longen(id);
    const listed = (await (await send(cookie, "GET", base)).json()) as Record<string, string>[];
    expect(listed[0]![field]).toBe(shortOver);
    const patched = await send(cookie, "PATCH", `${base}/${id}`, other);
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as Record<string, string>)[field]).toBe(shortOver);
  });
});

describe("貓咪名字字數上限", () => {
  it("新增與編輯 100 字可存、101 字回 400;已超過的讀得到全文,只改別欄可存", async () => {
    const { cookie, catId } = await setup();

    expect((await send(cookie, "POST", "", { name: shortOver })).status).toBe(400);
    expect((await send(cookie, "POST", "", { name: shortAt })).status).toBe(201);
    expect((await send(cookie, "PATCH", `/${catId}`, { name: shortOver })).status).toBe(400);
    expect((await send(cookie, "PATCH", `/${catId}`, { name: shortAt })).status).toBe(200);

    await repo.updateCat(catId, { name: shortOver });
    const patched = await send(cookie, "PATCH", `/${catId}`, { notes: "改" });
    expect(patched.status).toBe(200);
    expect(((await patched.json()) as { name: string }).name).toBe(shortOver);
  });
});
