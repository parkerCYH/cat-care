import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";
import { addCatMember } from "./testing.js";

const RECORD_KINDS = [
  { resource: "bowel-movements", create: { stoolType: "normal" }, change: { notes: "changed" } },
  { resource: "weight-records", create: { weightGrams: 4000, method: "catScale" }, change: { weightGrams: 4100 } },
  { resource: "fluid-injections", create: { volumeMl: 100, site: "left", fluidType: "normalSaline" }, change: { volumeMl: 120 } },
  { resource: "bloodwork-records", create: { glu: 90 }, change: { glu: 95 } },
];

type Player = Awaited<ReturnType<typeof newCatCarePlayer>>;

function call(player: Player, method: string, path: string, body?: object) {
  return app.request(`/api/v1/cat-care${path}`, {
    method,
    headers: { "content-type": "application/json", cookie: player.cookie },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("cat-care record edits after leaving a cat", () => {
  let owner: Player;
  let recorder: Player;

  beforeAll(async () => {
    owner = await newCatCarePlayer();
    recorder = await newCatCarePlayer();
  });

  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  async function newSharedCat() {
    const res = await call(owner, "POST", "/cats", { name: "Shared Cat" });
    const { id } = (await res.json()) as CatResponse;
    await addCatMember(id, recorder.playerId);
    return id;
  }

  async function createRecord(author: Player, catId: string, resource: string, body: object) {
    const res = await call(author, "POST", `/cats/${catId}/${resource}`, body);
    expect(res.status).toBe(201);
    return (await res.json()) as { id: string };
  }

  async function listRecords(catId: string, resource: string) {
    const res = await call(owner, "GET", `/cats/${catId}/${resource}`);
    expect(res.status).toBe(200);
    return (await res.json()) as { id: string }[];
  }

  async function leave(catId: string) {
    expect((await call(recorder, "DELETE", `/cats/${catId}/players/me`)).status).toBe(204);
  }

  describe.each(RECORD_KINDS)("$resource", ({ resource, create, change }) => {
    it("answers 404 to a former caregiver and keeps the record unchanged", async () => {
      const catId = await newSharedCat();
      const record = await createRecord(recorder, catId, resource, create);
      const path = `/cats/${catId}/${resource}/${record.id}`;
      await leave(catId);

      expect((await call(recorder, "PATCH", path, change)).status).toBe(404);
      expect((await call(recorder, "DELETE", path)).status).toBe(404);
      expect(await listRecords(catId, resource)).toEqual([record]);
    });

    it("lets a current caregiver edit and delete their own record", async () => {
      const catId = await newSharedCat();
      const record = await createRecord(recorder, catId, resource, create);
      const path = `/cats/${catId}/${resource}/${record.id}`;

      const patched = await call(recorder, "PATCH", path, change);
      expect(patched.status).toBe(200);
      expect(await patched.json()).toMatchObject(change);
      expect((await call(recorder, "DELETE", path)).status).toBe(204);
      expect(await listRecords(catId, resource)).toEqual([]);
    });

    it("answers 403 to a current caregiver on another Player's record", async () => {
      const catId = await newSharedCat();
      const record = await createRecord(owner, catId, resource, create);
      const path = `/cats/${catId}/${resource}/${record.id}`;

      expect((await call(recorder, "PATCH", path, change)).status).toBe(403);
      expect((await call(recorder, "DELETE", path)).status).toBe(403);
      expect(await listRecords(catId, resource)).toEqual([record]);
    });
  });

  it("lets a re-invited caregiver edit and delete their earlier record", async () => {
    const catId = await newSharedCat();
    const record = await createRecord(recorder, catId, "weight-records", { weightGrams: 4000, method: "catScale" });
    const path = `/cats/${catId}/weight-records/${record.id}`;
    await leave(catId);

    const invited = await call(owner, "POST", `/cats/${catId}/players`, { email: recorder.profile.email });
    expect(invited.ok).toBe(true);
    expect((await call(recorder, "PATCH", path, { weightGrams: 4100 })).status).toBe(200);
    expect((await call(recorder, "DELETE", path)).status).toBe(204);
  });
});
