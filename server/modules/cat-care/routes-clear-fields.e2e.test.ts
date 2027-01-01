import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { cleanupCatCarePlayers, newCatCarePlayer } from "./routes.e2e.helpers.js";

describe("cat-care clearing optional fields", () => {
  let cookie: string;

  beforeAll(async () => {
    ({ cookie } = await newCatCarePlayer());
  });

  afterAll(async () => {
    await cleanupCatCarePlayers();
  });

  async function send(method: string, path: string, body?: object) {
    const res = await app.request(`/api/v1/cat-care${path}`, {
      method,
      headers: { "content-type": "application/json", cookie },
      body: body && JSON.stringify(body),
    });
    expect(res.status).toBeLessThan(300);
    return res.json();
  }

  async function createCat() {
    const cat = await send("POST", "/cats", { name: "Mimi", birthdate: "2019-05-01", notes: "old" });
    return `/cats/${(cat as { id: string }).id}`;
  }

  it("clears the cat birthdate and notes", async () => {
    const path = await createCat();
    await send("PATCH", path, { birthdate: null, notes: null });
    expect(await send("GET", path)).toMatchObject({ birthdate: null, notes: null });
  });

  it("keeps the birthdate and notes when only the name changes", async () => {
    const path = await createCat();
    await send("PATCH", path, { name: "Nori" });
    expect(await send("GET", path)).toMatchObject({ name: "Nori", birthdate: "2019-05-01", notes: "old" });
  });

  it.each([
    ["weight-records", { weightGrams: 4000 }],
    ["fluid-injections", { site: "nape", volumeMl: 80, fluidType: "lactatedRingers" }],
  ])("clears the notes of %s", async (resource, body) => {
    const url = `${await createCat()}/${resource}`;
    const { id } = (await send("POST", url, { ...body, notes: "old" })) as { id: string };
    await send("PATCH", `${url}/${id}`, { notes: null });
    expect(await send("GET", url)).toMatchObject([{ id, notes: null }]);
  });
});
