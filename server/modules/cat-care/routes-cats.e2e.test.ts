import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import app from "../../app.js";
import { cleanupCatCarePlayers, newCatCarePlayer, type CatResponse } from "./routes.e2e.helpers.js";
import { addVomitRecord, listCatRows, listVomitRows } from "./testing.js";

describe("cat-care routes", () => {
  let ownerCookie: string;

  beforeAll(async () => {
    ownerCookie = (await newCatCarePlayer()).cookie;
  });

  afterAll(cleanupCatCarePlayers);

  it("rejects requests without an session", async () => {
    const res = await app.request("/api/v1/cat-care/cats", { method: "GET" });
    expect(res.status).toBe(401);
  });

  it("lets an authorized Player create a cat and become its member", async () => {
    const res = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Mochi", birthdate: "2019-05-01", notes: "kidney diet" }),
    });

    expect(res.status).toBe(201);
    const cat = (await res.json()) as CatResponse;
    expect(cat.name).toBe("Mochi");

    const listRes = await app.request("/api/v1/cat-care/cats", {
      headers: { cookie: ownerCookie },
    });
    const cats = (await listRes.json()) as CatResponse[];
    expect(cats.some((c) => c.id === cat.id)).toBe(true);

    const getRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: ownerCookie },
    });
    expect(getRes.status).toBe(200);
    expect(((await getRes.json()) as CatResponse).birthdate).toBe("2019-05-01");
  });

  const postCat = (body: object) =>
    app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify(body),
    });

  const catCount = async () => {
    const res = await app.request("/api/v1/cat-care/cats", { headers: { cookie: ownerCookie } });
    return ((await res.json()) as CatResponse[]).length;
  };

  it("creates a cat without a birthdate and stores it empty", async () => {
    const res = await postCat({ name: "No Birthday" });
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as CatResponse;

    const getRes = await app.request(`/api/v1/cat-care/cats/${id}`, { headers: { cookie: ownerCookie } });
    expect(((await getRes.json()) as CatResponse).birthdate).toBeNull();
  });

  it.each([
    { now: "2026-12-20T16:00:00Z", today: "2026-12-21", tomorrow: "2026-12-22" },
    { now: "2026-12-21T15:59:00Z", today: "2026-12-21", tomorrow: "2026-12-22" },
  ])("at $now creates a cat born $today and rejects creating one born $tomorrow", async ({ now, today, tomorrow }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    try {
      const before = await catCount();
      const rejected = await postCat({ name: "Tomorrow Cat", birthdate: tomorrow });
      expect(rejected.status).toBe(400);
      expect(await catCount()).toBe(before);

      const created = await postCat({ name: "Today Cat", birthdate: today });
      expect(created.status).toBe(201);
      expect(((await created.json()) as CatResponse).birthdate).toBe(today);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(["", "not-a-date", "2019/05/02", "2019-02-30"])(
    "rejects creating a cat with birthdate %j and adds no cat",
    async (birthdate) => {
      const before = await catCount();

      const res = await postCat({ name: "Bad Birthday", birthdate });
      expect(res.status).toBe(400);
      expect(await catCount()).toBe(before);
    },
  );

  it("404s a cat the caller is not a member of", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Someone Else's Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

        const other = await newCatCarePlayer();

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: other.cookie },
    });
    expect(res.status).toBe(404);
  });

  it("archives a cat instead of hard-deleting it (ticket #23)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Archive Test Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const archiveRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "DELETE",
      headers: { cookie: ownerCookie },
    });
    expect(archiveRes.status).toBe(200);
    const archived = (await archiveRes.json()) as CatResponse & { archivedAt: string };
    expect(archived.archivedAt).toBeTruthy();

    const listRes = await app.request("/api/v1/cat-care/cats", {
      headers: { cookie: ownerCookie },
    });
    const cats = (await listRes.json()) as CatResponse[];
    expect(cats.some((c) => c.id === cat.id)).toBe(false);

    const getRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: ownerCookie },
    });
    expect(getRes.status).toBe(404);

    const allCats = await listCatRows(cat.id);
    const gatewayCat = allCats.find((c) => c.id === cat.id);
    expect(gatewayCat?.archivedAt).toBeTruthy();
  });

  it("keeps the cat and its records in the database when the only caregiver deletes it", async () => {
    const owner = await newCatCarePlayer();
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: owner.cookie },
      body: JSON.stringify({ name: "Solo Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;
    await addVomitRecord(cat.id, owner.playerId);

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "DELETE",
      headers: { cookie: owner.cookie },
    });
    expect(res.status).toBe(200);

    const listRes = await app.request("/api/v1/cat-care/cats", { headers: { cookie: owner.cookie } });
    expect(await listRes.json()).toEqual([]);
    expect((await listCatRows(cat.id))[0]?.archivedAt).toBeTruthy();
    expect(await listVomitRows(cat.id)).toHaveLength(1);
  });

  it("refuses to delete a cat with two caregivers until the other one leaves", async () => {
    const holder = await newCatCarePlayer();
    const other = await newCatCarePlayer();
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: holder.cookie },
      body: JSON.stringify({ name: "Shared Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;
    const catUrl = `/api/v1/cat-care/cats/${cat.id}`;
    const send = (method: string, path: string, email: string) =>
      app.request(`${catUrl}${path}`, {
        method,
        headers: { "content-type": "application/json", cookie: holder.cookie },
        body: JSON.stringify({ email }),
      });
    expect((await send("POST", "/players", other.profile.email)).status).toBe(201);
    expect((await send("PUT", "/chip-player", holder.profile.email)).status).toBe(200);

    for (const { cookie } of [holder, other]) {
      const res = await app.request(catUrl, { method: "DELETE", headers: { cookie } });
      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({ error: "has_other_caregivers" });
    }
    for (const { cookie } of [holder, other]) {
      const listRes = await app.request("/api/v1/cat-care/cats", { headers: { cookie } });
      const cats = (await listRes.json()) as CatResponse[];
      expect(cats.map((c) => c.id)).toContain(cat.id);
    }

    const leaveRes = await app.request(`${catUrl}/players/me`, { method: "DELETE", headers: { cookie: other.cookie } });
    expect(leaveRes.status).toBe(204);
    const res = await app.request(catUrl, { method: "DELETE", headers: { cookie: holder.cookie } });
    expect(res.status).toBe(200);
  });

  it("404s archiving a cat the caller is not a member of", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Not Yours To Archive" }),
    });
    const cat = (await createRes.json()) as CatResponse;

        const other = await newCatCarePlayer();

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "DELETE",
      headers: { cookie: other.cookie },
    });
    expect(res.status).toBe(404);
  });

  it("lets a member partially update a cat's basic profile (ticket 07)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Old Name", birthdate: "2019-05-01", notes: "old notes" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const updateRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "New Name" }),
    });
    expect(updateRes.status).toBe(200);
    const updated = (await updateRes.json()) as CatResponse;
    expect(updated.name).toBe("New Name");
    expect(updated.birthdate).toBe("2019-05-01");
    expect(updated.notes).toBe("old notes");
  });

  it("404s updating a cat the caller is not a member of", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Not Yours To Edit" }),
    });
    const cat = (await createRes.json()) as CatResponse;

        const other = await newCatCarePlayer();

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: other.cookie,
      },
      body: JSON.stringify({ name: "Hijacked Name" }),
    });
    expect(res.status).toBe(404);
  });

  it.each([
    { now: "2026-12-31T16:30:00Z", tomorrow: "2027-01-02" },
    { now: "2026-06-15T04:00:00Z", tomorrow: "2026-06-16" },
  ])("at $now rejects an empty name and a future birthdate when updating a cat (ticket 07)", async ({ now, tomorrow }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    onTestFinished(() => void vi.useRealTimers());
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Validation Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const emptyNameRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "" }),
    });
    expect(emptyNameRes.status).toBe(400);

    const futureBirthdateRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ birthdate: tomorrow }),
    });
    expect(futureBirthdateRes.status).toBe(400);
  });

  async function createCatAs(cookie: string) {
    const headers = { "content-type": "application/json", cookie: cookie };
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Taipei Cat", birthdate: "2019-05-01" }),
    });
    const { id } = (await createRes.json()) as CatResponse;
    const path = `/api/v1/cat-care/cats/${id}`;
    return {
      patch: (body: Record<string, string>) =>
        app.request(path, { method: "PATCH", headers, body: JSON.stringify(body) }),
      read: async () => (await (await app.request(path, { headers })).json()) as CatResponse,
    };
  }

  it.each([
    { now: "2026-12-21T16:30:00Z", today: "2026-12-22", tomorrow: "2026-12-23" },
    { now: "2026-12-21T15:59:00Z", today: "2026-12-21", tomorrow: "2026-12-22" },
  ])("at $now stores birthdate $today and rejects $tomorrow", async ({ now, today, tomorrow }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    const { cookie } = await newCatCarePlayer();
    const cat = await createCatAs(cookie);

    const todayRes = await cat.patch({ birthdate: today });
    expect(todayRes.status).toBe(200);
    expect((await cat.read()).birthdate).toBe(today);

    const tomorrowRes = await cat.patch({ birthdate: tomorrow });
    expect(tomorrowRes.status).toBe(400);
    expect(await tomorrowRes.text()).toContain("birthdate must not be in the future");
    expect((await cat.read()).birthdate).toBe(today);
  });

  it("keeps the birthdate when only the name changes", async () => {
    const cat = await createCatAs(ownerCookie);

    const renameRes = await cat.patch({ name: "Renamed Cat" });
    expect(renameRes.status).toBe(200);
    const renamed = await cat.read();
    expect(renamed.name).toBe("Renamed Cat");
    expect(renamed.birthdate).toBe("2019-05-01");
  });

  it("keeps the birthdate when only the notes change", async () => {
    const cat = await createCatAs(ownerCookie);

    const notesRes = await cat.patch({ notes: "kidney diet" });
    expect(notesRes.status).toBe(200);
    const updated = await cat.read();
    expect(updated.notes).toBe("kidney diet");
    expect(updated.birthdate).toBe("2019-05-01");
  });

  it.each(["2019/05/02", "2019-5-2", "2019-05-02T00:00:00Z", "2019-02-30", ""])(
    "rejects birthdate %j that is not a YYYY-MM-DD date",
    async (birthdate) => {
      const cat = await createCatAs(ownerCookie);

      const res = await cat.patch({ birthdate });
      expect(res.status).toBe(400);
      expect((await cat.read()).birthdate).toBe("2019-05-01");
    },
  );
});
