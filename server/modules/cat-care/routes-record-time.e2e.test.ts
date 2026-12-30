import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, newCatCarePlayer, cleanupCatCarePlayers } from "./routes.e2e.helpers.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const types = [
  { path: "bowel-movements", field: "recordedAt", body: {} },
  { path: "vomit-records", field: "recordedAt", body: { vomitType: "bile" } },
  { path: "fluid-injections", field: "injectedAt", body: { site: "left", fluidType: "normalSaline", volumeMl: 100 } },
  { path: "weight-records", field: "measuredAt", body: { weightGrams: 4200 } },
  { path: "bloodwork-records", field: "recordedAt", body: { glu: 90 } },
];

const fromNow = (offset: number) => new Date(Date.now() + offset).toISOString();

describe.each(types)("cat-care $path record time", ({ path, field, body }) => {
  let cookie: string;

  beforeAll(async () => {
    cookie = (await newCatCarePlayer()).cookie;
  });

  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  function call(method: string, url: string, payload?: unknown) {
    return app.request(`/api/v1/cat-care${url}`, {
      method,
      headers: { "content-type": "application/json", cookie },
      ...(payload !== undefined ? { body: JSON.stringify(payload) } : {}),
    });
  }

  async function newBase() {
    const res = await call("POST", "/cats", { name: "Time Cat" });
    return `/cats/${((await res.json()) as CatResponse).id}/${path}`;
  }

  async function create(base: string, extra: Record<string, unknown> = {}) {
    const res = await call("POST", base, { ...body, ...extra });
    expect(res.status).toBe(201);
    return (await res.json()) as Record<string, string>;
  }

  async function list(base: string) {
    return (await (await call("GET", base)).json()) as Record<string, string>[];
  }

  it.each([HOUR, DAY])("rejects a time %i ms in the future on create and update", async (offset) => {
    const base = await newBase();
    const record = await create(base, { [field]: fromNow(-DAY) });
    const before = await list(base);

    for (const res of [
      await call("POST", base, { ...body, [field]: fromNow(offset) }),
      await call("PATCH", `${base}/${record.id}`, { [field]: fromNow(offset) }),
    ]) {
      expect(res.status).toBe(400);
      expect(await res.text()).toContain("record time must not be later than now");
    }

    expect(await list(base)).toEqual(before);
  });

  it.each([-DAY, 0, MINUTE])("accepts a time offset by %i ms on create and update", async (offset) => {
    const base = await newBase();
    const createdAt = fromNow(offset);
    const record = await create(base, { [field]: createdAt });
    expect(new Date(record[field]!).toISOString()).toBe(createdAt);

    const updatedAt = fromNow(offset);
    const res = await call("PATCH", `${base}/${record.id}`, { [field]: updatedAt });
    expect(res.status).toBe(200);
    expect(new Date(((await res.json()) as Record<string, string>)[field]!).toISOString()).toBe(updatedAt);
  });

  it("allows up to five minutes of clock skew and no more", async () => {
    const base = await newBase();
    const record = await create(base, { [field]: fromNow(4 * MINUTE) });
    const before = await list(base);

    for (const res of [
      await call("POST", base, { ...body, [field]: fromNow(6 * MINUTE) }),
      await call("PATCH", `${base}/${record.id}`, { [field]: fromNow(6 * MINUTE) }),
    ]) {
      expect(res.status).toBe(400);
    }

    expect(await list(base)).toEqual(before);
    expect((await call("PATCH", `${base}/${record.id}`, { [field]: fromNow(4 * MINUTE) })).status).toBe(200);
  });

  it("uses now on create without a time and keeps it on update without a time", async () => {
    const base = await newBase();
    const before = Date.now();
    const record = await create(base);
    expect(Date.parse(record[field]!)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(record[field]!)).toBeLessThanOrEqual(Date.now());

    const res = await call("PATCH", `${base}/${record.id}`, { notes: "edited", glu: 91 });
    expect(res.status).toBe(200);
    expect(((await res.json()) as Record<string, string>)[field]).toBe(record[field]);
  });
});
