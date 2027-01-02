import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, newCatCarePlayer, cleanupCatCarePlayers } from "./routes.e2e.helpers.js";
import { addCatMember } from "./testing.js";

type Feeding = { id: string; food: string; grams: number | null; portions: number | null; notes: string | null };

const api = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(`/api/v1/cat-care${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("feeding records", () => {
  let owner: Awaited<ReturnType<typeof newCatCarePlayer>>;
  let catId: string;

  beforeAll(async () => {
    owner = await newCatCarePlayer();
    catId = ((await (await api(owner.cookie, "POST", "/cats", { name: "Feeding Cat" })).json()) as CatResponse).id;
  });

  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  const create = async (body: unknown) =>
    (await (await api(owner.cookie, "POST", `/cats/${catId}/feeding-records`, body)).json()) as Feeding;
  const read = async (id: string) => (await (await api(owner.cookie, "GET", `/feeding-records/${id}`)).json()) as Feeding;

  it("creates, reads, edits and deletes a feeding record", async () => {
    const record = await create({ food: "dry", grams: 10, notes: "早餐" });
    expect(await read(record.id)).toMatchObject({ food: "dry", grams: 10, portions: null, notes: "早餐" });
    const list = (await (await api(owner.cookie, "GET", `/cats/${catId}/feeding-records`)).json()) as Feeding[];
    expect(list.map((row) => row.id)).toContain(record.id);
    const path = `/cats/${catId}/feeding-records/${record.id}`;
    expect((await api(owner.cookie, "PATCH", path, { grams: 12 })).status).toBe(200);
    expect((await read(record.id)).grams).toBe(12);
    expect((await api(owner.cookie, "DELETE", path)).status).toBe(204);
    expect((await api(owner.cookie, "GET", `/feeding-records/${record.id}`)).status).toBe(404);
  });

  it.each([
    ["no food", { grams: 10 }],
    ["dry without grams", { food: "dry", portions: 1 }],
    ["can without portions", { food: "can", grams: 10 }],
    ["zero grams", { food: "dry", grams: 0 }],
    ["quarter portion", { food: "can", portions: 0.25 }],
    ["uneven portion", { food: "can", portions: 1.2 }],
    ["other without text", { food: "other", portions: 1, foodOther: "  " }],
    ["long other text", { food: "other", portions: 1, foodOther: "a".repeat(101) }],
    ["long notes", { food: "can", portions: 1, notes: "a".repeat(2001) }],
  ])("rejects %s", async (_name, body) => {
    expect((await api(owner.cookie, "POST", `/cats/${catId}/feeding-records`, body)).status).toBe(400);
  });

  it("hides records from non-members and lets only the recorder change them", async () => {
    const record = await create({ food: "can", portions: 1 });
    const path = `/cats/${catId}/feeding-records/${record.id}`;
    const stranger = await newCatCarePlayer();
    expect((await api(stranger.cookie, "GET", `/feeding-records/${record.id}`)).status).toBe(404);
    expect((await api(stranger.cookie, "GET", `/cats/${catId}/feeding-records`)).status).toBe(404);
    expect((await api(stranger.cookie, "PATCH", path, { portions: 2 })).status).toBe(404);
    expect((await api(stranger.cookie, "DELETE", path)).status).toBe(404);
    const member = await newCatCarePlayer();
    await addCatMember(catId, member.playerId);
    expect((await api(member.cookie, "GET", `/feeding-records/${record.id}`)).status).toBe(200);
    expect((await api(member.cookie, "PATCH", path, { portions: 2 })).status).toBe(403);
    expect((await api(member.cookie, "DELETE", path)).status).toBe(403);
  });

  it("puts records around Taipei midnight on the right day", async () => {
    const before = await create({ food: "can", portions: 1, recordedAt: "2026-03-01T15:59:00.000Z" });
    const after = await create({ food: "can", portions: 1, recordedAt: "2026-03-01T16:01:00.000Z" });
    const ids = async (day: string) => {
      const res = await api(owner.cookie, "GET", `/cats/${catId}/timeline?from=${day}&to=${day}`);
      const { items } = (await res.json()) as { items: { id: string; type: string }[] };
      return items.filter((item) => item.type === "feeding").map((item) => item.id);
    };
    expect(await ids("2026-03-01")).toEqual([before.id]);
    expect(await ids("2026-03-02")).toEqual([after.id]);
  });

  it("clears notes and keeps only the amount of the new food", async () => {
    const record = await create({ food: "dry", grams: 10, notes: "早餐" });
    const path = `/cats/${catId}/feeding-records/${record.id}`;
    await api(owner.cookie, "PATCH", path, { notes: "", food: "can", portions: 1.5 });
    expect(await read(record.id)).toMatchObject({ food: "can", grams: null, portions: 1.5, notes: "" });
    await api(owner.cookie, "PATCH", path, { food: "dry", grams: 8 });
    expect(await read(record.id)).toMatchObject({ food: "dry", grams: 8, portions: null });
  });
});
