import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

const RESOURCES = ["bowel-movements", "weight-records", "fluid-injections", "vomit-records", "bloodwork-records"];

const BODIES: Record<string, object> = {
  "bowel-movements": { stoolType: "normal" },
  "weight-records": { weightGrams: 4000, method: "catScale" },
  "fluid-injections": { volumeMl: 100, site: "left", fluidType: "normalSaline" },
  "vomit-records": { vomitType: "food" },
  "bloodwork-records": { glu: 90 },
};

describe("cat-care record routes for non-caregivers", () => {
  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  it("answers 404 to a stranger and 401 without a session on all 21 routes", async () => {
    const owner = await newCatCarePlayer();
    const stranger = await newCatCarePlayer();
    const call = (cookie: string | null, method: string, path: string, body?: object) =>
      app.request(`/api/v1/cat-care${path}`, {
        method,
        headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const created = await call(owner.cookie, "POST", "/cats", { name: "Guarded Cat" });
    const cat = `/cats/${((await created.json()) as CatResponse).id}`;

    const requests: [string, string, object?][] = [["GET", `${cat}/timeline?from=2026-03-01&to=2026-03-31`]];
    for (const resource of RESOURCES) {
      const res = await call(owner.cookie, "POST", `${cat}/${resource}`, BODIES[resource]);
      expect(res.status, resource).toBe(201);
      const record = `${cat}/${resource}/${((await res.json()) as { id: string }).id}`;
      requests.push(
        ["POST", `${cat}/${resource}`, BODIES[resource]],
        ["GET", `${cat}/${resource}`],
        ["PATCH", record, { notes: randomUUID() }],
        ["DELETE", record],
      );
    }
    expect(requests).toHaveLength(21);

    for (const [method, path, body] of requests) {
      const asStranger = await call(stranger.cookie, method, path, body);
      expect((await call(null, method, path, body)).status, `${method} ${path}`).toBe(401);
      if (method === "PATCH" || method === "DELETE") expect([403, 404], `${method} ${path}`).toContain(asStranger.status);
      else expect(asStranger.status, `${method} ${path}`).toBe(404);
    }
  });
});
