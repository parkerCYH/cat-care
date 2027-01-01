import { afterAll, describe, expect, it, onTestFinished, vi } from "vitest";
import app from "../../app.js";
import { createBloodworkRecord } from "./repository.js";
import { cleanupCatCarePlayers, newCatCarePlayer, type CatResponse } from "./routes.e2e.helpers.js";

afterAll(cleanupCatCarePlayers);

const taipeiDate = (offsetDays: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(Date.now() + offsetDays * 86_400_000);

const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(`/api/v1/cat-care${path}`, {
    method,
    headers: { cookie, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function ownerWithCat() {
  const owner = await newCatCarePlayer();
  const cat = (await (await call(owner.cookie, "POST", "/cats", { name: "Mimi" })).json()) as CatResponse;
  return { owner, catId: cat.id, visits: `/cats/${cat.id}/visit-records` };
}

const createVisit = async (cookie: string, path: string, body: unknown) =>
  (await (await call(cookie, "POST", path, body)).json()) as { id: string };

describe("visit records", () => {
  it("creates with only a date and reads every field back", async () => {
    const { owner, visits } = await ownerWithCat();
    const dateOnly = await call(owner.cookie, "POST", visits, { visitDate: taipeiDate(-3) });
    expect(dateOnly.status).toBe(201);
    const full = {
      visitDate: taipeiDate(-1),
      hospital: "Happy Vet",
      reason: "checkup",
      vetAdvice: "less dry food",
      medication: "none",
      nextVisitDate: taipeiDate(30),
    };
    expect((await call(owner.cookie, "POST", visits, full)).status).toBe(201);
    const list = (await (await call(owner.cookie, "GET", visits)).json()) as Record<string, unknown>[];
    expect(list[0]).toMatchObject({ ...full, recordedByName: owner.profile.name });
    expect(list[1]).toMatchObject({ visitDate: taipeiDate(-3), hospital: null, nextVisitDate: null });
  });

  it("rejects a future visit date and a next visit before the visit", async () => {
    const { owner, visits } = await ownerWithCat();
    expect((await call(owner.cookie, "POST", visits, { visitDate: taipeiDate(1) })).status).toBe(400);
    const early = { visitDate: taipeiDate(-1), nextVisitDate: taipeiDate(-2) };
    expect((await call(owner.cookie, "POST", visits, early)).status).toBe(400);
    const { id } = await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-5), nextVisitDate: taipeiDate(-4) });
    expect((await call(owner.cookie, "PATCH", `${visits}/${id}`, { visitDate: taipeiDate(-1) })).status).toBe(400);
    expect((await call(owner.cookie, "PATCH", `${visits}/${id}`, { nextVisitDate: null })).status).toBe(200);
  });

  it("lets another caregiver edit and delete, and blocks strangers, leavers and deleted cats", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    const other = await newCatCarePlayer();
    const stranger = await newCatCarePlayer();
    await call(owner.cookie, "POST", `/cats/${catId}/players`, { email: other.profile.email });
    const { id } = await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-1) });
    const edited = await call(other.cookie, "PATCH", `${visits}/${id}`, { reason: "vomiting" });
    expect(edited.status).toBe(200);
    expect((await call(stranger.cookie, "GET", visits)).status).toBe(404);
    expect((await call(stranger.cookie, "DELETE", `${visits}/${id}`)).status).toBe(404);
    expect((await call(other.cookie, "DELETE", `${visits}/${id}`)).status).toBe(204);

    const kept = await createVisit(other.cookie, visits, { visitDate: taipeiDate(-1) });
    await call(other.cookie, "DELETE", `/cats/${catId}/players/me`);
    expect((await call(other.cookie, "GET", visits)).status).toBe(404);
    expect((await call(other.cookie, "PATCH", `${visits}/${kept.id}`, { reason: "x" })).status).toBe(404);
    const list = (await (await call(owner.cookie, "GET", visits)).json()) as { recordedByName: string }[];
    expect(list[0]!.recordedByName).toBe(other.profile.name);

    expect((await call(owner.cookie, "DELETE", `/cats/${catId}`)).status).toBeLessThan(300);
    expect((await call(owner.cookie, "GET", visits)).status).toBe(404);
    const range = `from=${taipeiDate(-7)}&to=${taipeiDate(0)}`;
    expect((await call(owner.cookie, "GET", `/cats/${catId}/timeline?${range}`)).status).toBe(404);
  });

  it("rejects every write from strangers, leavers and on deleted cats, leaving the record unchanged", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    const leaver = await newCatCarePlayer();
    const stranger = await newCatCarePlayer();
    await call(owner.cookie, "POST", `/cats/${catId}/players`, { email: leaver.profile.email });
    const { id } = await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-1), reason: "kept" });
    await call(leaver.cookie, "DELETE", `/cats/${catId}/players/me`);

    const writes = async (cookie: string) => [
      (await call(cookie, "POST", visits, { visitDate: taipeiDate(-1) })).status,
      (await call(cookie, "PATCH", `${visits}/${id}`, { reason: "changed" })).status,
      (await call(cookie, "DELETE", `${visits}/${id}`)).status,
    ];
    expect(await writes(stranger.cookie)).toEqual([404, 404, 404]);
    expect(await writes(leaver.cookie)).toEqual([404, 404, 404]);
    expect((await call(leaver.cookie, "GET", visits)).status).toBe(404);
    const list = (await (await call(owner.cookie, "GET", visits)).json()) as { reason: string }[];
    expect(list.map((record) => record.reason)).toEqual(["kept"]);

    expect((await call(owner.cookie, "DELETE", `/cats/${catId}`)).status).toBeLessThan(300);
    expect(await writes(owner.cookie)).toEqual([404, 404, 404]);
  });

  it("shows a visit recorded for today in the morning in that day's timeline", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-31T23:00:00Z"));
    onTestFinished(() => void vi.useRealTimers());
    const { owner, catId, visits } = await ownerWithCat();
    const today = "2027-01-01";
    const created = await call(owner.cookie, "POST", visits, { visitDate: today, hospital: "Morning Vet" });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };

    const res = await call(owner.cookie, "GET", `/cats/${catId}/timeline?from=${today}&to=${today}`);
    const { items } = (await res.json()) as { items: { id: string; type: string }[] };
    expect(items).toEqual([expect.objectContaining({ id, type: "visit" })]);
  });

  it("merges visits into the timeline in time order", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-20), hospital: "Old" });
    await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-2), hospital: "Happy Vet" });
    for (const [offset, time] of [[-2, "13:00"], [-2, "11:00"]] as const) {
      await call(owner.cookie, "POST", `/cats/${catId}/weight-records`, {
        measuredAt: new Date(`${taipeiDate(offset)}T${time}:00+08:00`).toISOString(),
        weightGrams: 4000,
      });
    }
    const range = `from=${taipeiDate(-7)}&to=${taipeiDate(0)}`;
    const body = (await (await call(owner.cookie, "GET", `/cats/${catId}/timeline?${range}`)).json()) as {
      items: { type: string; hospital?: string }[];
      previousDate: string;
    };
    expect(body.items.map((item) => item.type)).toEqual(["weight", "visit", "weight"]);
    expect(body.items[1]!.hospital).toBe("Happy Vet");
    expect(body.previousDate).toBe(taipeiDate(-20));
  });
});

describe("visit record bloodwork link", () => {
  const createBloodwork = async (cookie: string, catId: string) =>
    (await (
      await call(cookie, "POST", `/cats/${catId}/bloodwork-records`, { recordedAt: new Date().toISOString(), glu: 90 })
    ).json()) as { id: string };

  const linkedId = async (cookie: string, visits: string) =>
    ((await (await call(cookie, "GET", visits)).json()) as { bloodworkRecordId: string | null }[])[0]!
      .bloodworkRecordId;

  it("links, relinks and unlinks a confirmed report", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    const first = await createBloodwork(owner.cookie, catId);
    const second = await createBloodwork(owner.cookie, catId);
    const { id } = await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-1), bloodworkRecordId: first.id });
    expect(await linkedId(owner.cookie, visits)).toBe(first.id);
    await call(owner.cookie, "PATCH", `${visits}/${id}`, { bloodworkRecordId: second.id });
    expect(await linkedId(owner.cookie, visits)).toBe(second.id);
    await call(owner.cookie, "PATCH", `${visits}/${id}`, { bloodworkRecordId: null });
    expect(await linkedId(owner.cookie, visits)).toBeNull();
  });

  it("rejects another cat's report and a draft", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    const otherCat = (await (await call(owner.cookie, "POST", "/cats", { name: "Nana" })).json()) as CatResponse;
    const foreign = await createBloodwork(owner.cookie, otherCat.id);
    const draft = await createBloodworkRecord({
      catId,
      recordedBy: owner.playerId,
      recordedAt: new Date(),
      status: "draft",
    });
    const { id } = await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-1) });
    for (const bloodworkRecordId of [foreign.id, draft.id]) {
      const body = { visitDate: taipeiDate(-1), bloodworkRecordId };
      expect((await call(owner.cookie, "POST", visits, body)).status).toBe(400);
      expect((await call(owner.cookie, "PATCH", `${visits}/${id}`, { bloodworkRecordId })).status).toBe(400);
    }
    expect(await linkedId(owner.cookie, visits)).toBeNull();
  });

  it("keeps the visit without a link when the report is deleted", async () => {
    const { owner, catId, visits } = await ownerWithCat();
    const report = await createBloodwork(owner.cookie, catId);
    await createVisit(owner.cookie, visits, { visitDate: taipeiDate(-1), bloodworkRecordId: report.id });
    const removed = await call(owner.cookie, "DELETE", `/cats/${catId}/bloodwork-records/${report.id}`);
    expect(removed.status).toBeLessThan(300);
    expect(await linkedId(owner.cookie, visits)).toBeNull();
  });
});
