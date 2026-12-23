import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { upsertPlayer } from "../auth/testing.js";
import { cleanupCatCarePlayers, newCatCarePlayer, type CatResponse } from "./routes.e2e.helpers.js";

const BASE = "/api/v1/cat-care";

const call = (cookie: string | null, method: string, path: string, body?: unknown) =>
  app.request(`${BASE}${path}`, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });

async function createCat(cookie: string, name: string) {
  const response = await call(cookie, "POST", "/cats", { name, notes: "original" });
  return ((await response.json()) as CatResponse).id;
}

const listIds = async (cookie: string) =>
  ((await (await call(cookie, "GET", "/cats")).json()) as CatResponse[]).map((cat) => cat.id);

const memberIds = async (cookie: string, catId: string) =>
  ((await (await call(cookie, "GET", `/cats/${catId}/players`)).json()) as { id: string }[])
    .map((player) => player.id)
    .sort();

const routes = (catId: string, email: string): [string, string, unknown?][] => [
  ["GET", "/cats"],
  ["POST", "/cats", { name: "x" }],
  ["GET", `/cats/${catId}`],
  ["PATCH", `/cats/${catId}`, { name: "x" }],
  ["DELETE", `/cats/${catId}`],
  ["GET", `/cats/${catId}/players`],
  ["POST", `/cats/${catId}/players`, { email }],
  ["DELETE", `/cats/${catId}/players/me`],
  ["PUT", `/cats/${catId}/chip-player`, { email }],
];

describe("cat-care 驗收", () => {
  afterAll(cleanupCatCarePlayers);

  it("沒登入打貓咪與照護者的每一支 API 都回 401", async () => {
    for (const [method, path, body] of routes(randomUUID(), "a@example.test")) {
      const response = await call(null, method, path, body);
      expect([method, path, response.status]).toEqual([method, path, 401]);
    }
  });

  it("不是這隻貓的照護者,每一支 API 都回 404,貓和照護者沒有任何改變", async () => {
    const owner = await newCatCarePlayer();
    const outsider = await newCatCarePlayer();
    const catId = await createCat(owner.cookie, "Private Cat");
    await createCat(outsider.cookie, "Outsider Cat");

    expect(await listIds(outsider.cookie)).not.toContain(catId);
    for (const [method, path, body] of routes(catId, outsider.profile.email).slice(2)) {
      const response = await call(outsider.cookie, method, path, body);
      expect([method, path, response.status]).toEqual([method, path, 404]);
    }

    const cat = (await (await call(owner.cookie, "GET", `/cats/${catId}`)).json()) as CatResponse;
    expect(cat).toMatchObject({ name: "Private Cat", notes: "original", chipPlayerId: null });
    expect(await listIds(owner.cookie)).toContain(catId);
    expect(await memberIds(owner.cookie, catId)).toEqual([owner.playerId]);
  });

  it("受邀的人馬上在清單看到貓;會員表存的 Email 有大寫,用小寫邀請也找得到", async () => {
    const owner = await newCatCarePlayer();
    const friend = await newCatCarePlayer();
    const catId = await createCat(owner.cookie, "Shared Cat");
    await upsertPlayer({ sub: friend.playerId, email: `Mixed.Case-${friend.playerId}@Example.TEST`, name: "朋友" });

    const invited = await call(owner.cookie, "POST", `/cats/${catId}/players`, {
      email: `mixed.case-${friend.playerId}@example.test`,
    });

    expect(invited.status).toBe(201);
    expect(await listIds(friend.cookie)).toContain(catId);
    expect(await memberIds(friend.cookie, catId)).toEqual([owner.playerId, friend.playerId].sort());
  });

  it("晶片登記人有別的照護者在也不能退出;非登記人可以退;只剩登記人仍不能退", async () => {
    const holder = await newCatCarePlayer();
    const friend = await newCatCarePlayer();
    const catId = await createCat(holder.cookie, "Chip Cat");
    await call(holder.cookie, "POST", `/cats/${catId}/players`, { email: friend.profile.email });
    await call(holder.cookie, "PUT", `/cats/${catId}/chip-player`, { email: holder.profile.email });
    const leave = (cookie: string) => call(cookie, "DELETE", `/cats/${catId}/players/me`);

    const refused = await leave(holder.cookie);
    expect([refused.status, await refused.json()]).toEqual([409, { error: "chip_holder" }]);
    expect((await leave(friend.cookie)).status).toBe(204);
    const alone = await leave(holder.cookie);
    expect([alone.status, await alone.json()]).toEqual([409, { error: "chip_holder" }]);
    expect(await memberIds(holder.cookie, catId)).toEqual([holder.playerId]);
  });

  it("沒有晶片登記人時,被拒絕退出的最後一個照護者還在", async () => {
    const owner = await newCatCarePlayer();
    const catId = await createCat(owner.cookie, "Lonely Cat");

    const refused = await call(owner.cookie, "DELETE", `/cats/${catId}/players/me`);

    expect([refused.status, await refused.json()]).toEqual([409, { error: "would_orphan" }]);
    expect(await memberIds(owner.cookie, catId)).toEqual([owner.playerId]);
  });
});
