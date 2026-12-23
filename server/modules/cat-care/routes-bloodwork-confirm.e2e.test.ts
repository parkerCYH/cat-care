import { afterAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { CatResponse, cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";
import { createDraftBloodworkRecord } from "./testing.js";

describe("cat-care draft bloodwork", () => {
  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  it("confirms a draft record via PATCH status, optionally alongside edited field values", async () => {
    const owner = await newCatCarePlayer();
    const headers = { "content-type": "application/json", cookie: owner.cookie };
    const created = await app.request("/api/v1/cat-care/cats", { method: "POST", headers, body: JSON.stringify({ name: "Draft Cat" }) });
    const cat = (await created.json()) as CatResponse;
    const draft = await createDraftBloodworkRecord(cat.id, owner.playerId, { glu: 90 });

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}/bloodwork-records/${draft.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ status: "confirmed", glu: 95 }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: draft.id, status: "confirmed", glu: 95 });
  });
});
