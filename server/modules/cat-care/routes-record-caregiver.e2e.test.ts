import { afterAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const RECORDS = [
  { resource: "bowel-movements", type: "bowel", body: { stoolType: "normal", notes: "original" } },
  { resource: "weight-records", type: "weight", body: { weightGrams: 4000, method: "catScale", notes: "original" } },
  { resource: "fluid-injections", type: "fluid", body: { volumeMl: 100, site: "left", fluidType: "normalSaline", notes: "original" } },
  { resource: "vomit-records", type: "vomit", body: { vomitType: "food", notes: "original" } },
  { resource: "bloodwork-records", type: "bloodwork", body: { glu: 90 } },
];

const PATCHES: Record<string, object> = {
  "bowel-movements": { notes: "changed" },
  "weight-records": { notes: "changed" },
  "fluid-injections": { notes: "changed" },
  "vomit-records": { notes: "changed" },
  "bloodwork-records": { glu: 123 },
};

const AT = "2026-03-10T04:00:00.000Z";
const TIME_FIELDS: Record<string, string> = {
  "bowel-movements": "recordedAt",
  "weight-records": "measuredAt",
  "fluid-injections": "injectedAt",
  "vomit-records": "recordedAt",
  "bloodwork-records": "recordedAt",
};

function call(cookie: string, method: string, path: string, body?: object) {
  return app.request(`/api/v1/cat-care${path}`, {
    method,
    headers: { "content-type": "application/json", cookie },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function newCat(cookie: string) {
  const res = await call(cookie, "POST", "/cats", { name: "Caregiver Cat" });
  return ((await res.json()) as CatResponse).id;
}

describe("cat-care records shared between caregivers", () => {
  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  it.each(RECORDS)("$resource: a co-caregiver can only view, the recorder can edit and delete", async ({ resource, type, body }) => {
    const owner = await newCatCarePlayer();
    const member = await newCatCarePlayer();
    const stranger = await newCatCarePlayer();
    const catId = await newCat(owner.cookie);
    const invited = await call(owner.cookie, "POST", `/cats/${catId}/players`, { email: member.profile.email });
    expect(invited.ok).toBe(true);
    const list = `/cats/${catId}/${resource}`;

    const created = await call(owner.cookie, "POST", list, { ...body, [TIME_FIELDS[resource]!]: AT });
    expect(created.status).toBe(201);
    const original = (await created.json()) as { id: string };
    const item = `${list}/${original.id}`;
    const rows = async (cookie: string) => {
      const res = await call(cookie, "GET", list);
      expect(res.status).toBe(200);
      return (await res.json()) as unknown[];
    };

    expect(await rows(member.cookie)).toEqual([original]);
    const timeline = await call(member.cookie, "GET", `/cats/${catId}/timeline?from=2026-03-10&to=2026-03-10`);
    expect(((await timeline.json()) as { items: { type: string; id: string }[] }).items).toEqual([
      expect.objectContaining({ type, id: original.id }),
    ]);
    expect((await call(member.cookie, "PATCH", item, PATCHES[resource])).status).toBe(403);
    expect((await call(member.cookie, "DELETE", item)).status).toBe(403);

    const strangerCat = await newCat(stranger.cookie);
    const attempts: [string, string, object?][] = [
      ["POST", list, body],
      ["GET", list],
      ["PATCH", item, PATCHES[resource]],
      ["DELETE", item],
      ["GET", `/cats/${catId}/timeline?from=2026-03-10&to=2026-03-10`],
    ];
    for (const [method, path, payload] of attempts) {
      const res = await call(stranger.cookie, method, path, payload);
      expect([403, 404], `${method} ${path}`).toContain(res.status);
      expect(Object.keys((await res.json()) as object), `${method} ${path}`).toEqual(["error"]);
    }
    const viaOwnCat = `/cats/${strangerCat}/${resource}/${original.id}`;
    expect((await call(stranger.cookie, "PATCH", viaOwnCat, PATCHES[resource])).status).toBe(404);
    expect((await call(stranger.cookie, "DELETE", viaOwnCat)).status).toBe(404);

    expect(await rows(owner.cookie)).toEqual([original]);

    const edited = await call(owner.cookie, "PATCH", item, PATCHES[resource]);
    expect(edited.status).toBe(200);
    expect(await rows(member.cookie)).toEqual([{ ...original, ...PATCHES[resource] }]);

    expect((await call(owner.cookie, "DELETE", item)).status).toBe(204);
    expect(await rows(member.cookie)).toEqual([]);
  });
});
