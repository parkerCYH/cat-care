import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { cleanupCatCarePlayers, newCatCarePlayer, type CatResponse } from "./routes.e2e.helpers.js";

describe("cat-care routes", () => {
  let ownerCookie: string;
  let ownerEmail: string;

  beforeAll(async () => {
    const owner = await newCatCarePlayer();
    ownerCookie = owner.cookie;
    ownerEmail = owner.profile.email;
  });

  afterAll(cleanupCatCarePlayers);

  it("lets a member invite an existing Player by email, who then gains access (ticket #24)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Invite Test Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const invitee = await newCatCarePlayer();

    const beforeRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: invitee.cookie },
    });
    expect(beforeRes.status).toBe(404);

    const inviteRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: invitee.profile.email }),
    });
    expect(inviteRes.status).toBe(201);
    const invited = (await inviteRes.json()) as { id: string; email: string };
    expect(invited.email).toBe(invitee.profile.email);

    const afterRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: invitee.cookie },
    });
    expect(afterRes.status).toBe(200);
  });

  it("404s inviting an email with no cat-care account", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Invite Unknown Email Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: `nobody-${randomUUID()}@example.com` }),
    });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "player_not_found" });
  });

  it("404s a non-member trying to invite someone into a cat", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Not Yours To Invite Into" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const outsider = await newCatCarePlayer();
    const someoneElse = await newCatCarePlayer();

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: outsider.cookie,
      },
      body: JSON.stringify({ email: someoneElse.profile.email }),
    });
    expect(res.status).toBe(404);
  });

  it("lets a member leave a cat, but 404s leaving one they don't belong to (ticket #24)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Leave Test Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const member = await newCatCarePlayer();
    await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: member.profile.email }),
    });

    const leaveRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players/me`, {
      method: "DELETE",
      headers: { cookie: member.cookie },
    });
    expect(leaveRes.status).toBe(204);

    const afterRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: member.cookie },
    });
    expect(afterRes.status).toBe(404);

    const secondLeaveRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players/me`, {
      method: "DELETE",
      headers: { cookie: member.cookie },
    });
    expect(secondLeaveRes.status).toBe(404);
  });

  it("refuses to let the last member of a chip-less cat leave (would orphan it)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Sole Member Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const res = await app.request(`/api/v1/cat-care/cats/${cat.id}/players/me`, {
      method: "DELETE",
      headers: { cookie: ownerCookie },
    });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("would_orphan");
  });

  it("sets and transfers the chip-registration custodian; custodian can't leave until transferred (ticket #24)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Chip Player Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const successor = await newCatCarePlayer();
    await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: successor.profile.email }),
    });

    const nonMember = await newCatCarePlayer();
    const rejectedRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/chip-player`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: nonMember.profile.email }),
    });
    expect(rejectedRes.status).toBe(409);

    const setRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/chip-player`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: ownerEmail }),
    });
    expect(setRes.status).toBe(200);
    const cat1 = (await setRes.json()) as CatResponse;
    expect(cat1.chipPlayerId).toBeTruthy();

    const blockedLeaveRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players/me`, {
      method: "DELETE",
      headers: { cookie: ownerCookie },
    });
    expect(blockedLeaveRes.status).toBe(409);
    const blockedBody = (await blockedLeaveRes.json()) as { error: string };
    expect(blockedBody.error).toBe("chip_holder");

    const transferRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/chip-player`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: successor.profile.email }),
    });
    expect(transferRes.status).toBe(200);

    const leaveAfterTransferRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players/me`, {
      method: "DELETE",
      headers: { cookie: ownerCookie },
    });
    expect(leaveAfterTransferRes.status).toBe(204);
  });

  it("lists cat_players members, and 404s for a non-member (ticket #25)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Members List Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;

    const coCaretaker = await newCatCarePlayer();
    await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: coCaretaker.profile.email }),
    });

    const listRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      headers: { cookie: ownerCookie },
    });
    expect(listRes.status).toBe(200);
    const members = (await listRes.json()) as Array<{ id: string; email: string }>;
    expect(members.some((m) => m.email === ownerEmail)).toBe(true);
    expect(members.some((m) => m.email === coCaretaker.profile.email)).toBe(true);

    const outsider = await newCatCarePlayer();
    const forbiddenRes = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      headers: { cookie: outsider.cookie },
    });
    expect(forbiddenRes.status).toBe(404);
  });

  it("returns chipPlayerId in GET /cats and GET /cats/{catId} before and after it's set (ticket #25)", async () => {
    const createRes = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ name: "Chip Field Visibility Cat" }),
    });
    const cat = (await createRes.json()) as CatResponse;
    expect(cat.chipPlayerId ?? null).toBeNull();

    const getBeforeRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: ownerCookie },
    });
    const beforeCat = (await getBeforeRes.json()) as CatResponse;
    expect(beforeCat.chipPlayerId ?? null).toBeNull();

    const listBeforeRes = await app.request("/api/v1/cat-care/cats", {
      headers: { cookie: ownerCookie },
    });
    const listBefore = (await listBeforeRes.json()) as CatResponse[];
    expect(listBefore.find((c) => c.id === cat.id)?.chipPlayerId ?? null).toBeNull();

    await app.request(`/api/v1/cat-care/cats/${cat.id}/chip-player`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        cookie: ownerCookie,
      },
      body: JSON.stringify({ email: ownerEmail }),
    });

    const getAfterRes = await app.request(`/api/v1/cat-care/cats/${cat.id}`, {
      headers: { cookie: ownerCookie },
    });
    const afterCat = (await getAfterRes.json()) as CatResponse;
    expect(afterCat.chipPlayerId).toBeTruthy();

    const listAfterRes = await app.request("/api/v1/cat-care/cats", {
      headers: { cookie: ownerCookie },
    });
    const listAfter = (await listAfterRes.json()) as CatResponse[];
    expect(listAfter.find((c) => c.id === cat.id)?.chipPlayerId).toBeTruthy();
  });

  it("finds an invited Player regardless of the email case", async () => {
    const created = await app.request("/api/v1/cat-care/cats", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ name: "Case Cat" }),
    });
    const cat = (await created.json()) as CatResponse;
    const friend = await newCatCarePlayer();
    const invited = await app.request(`/api/v1/cat-care/cats/${cat.id}/players`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: ownerCookie },
      body: JSON.stringify({ email: friend.profile.email.toUpperCase() }),
    });
    expect(invited.status).toBe(201);
    const seen = await app.request(`/api/v1/cat-care/cats/${cat.id}`, { headers: { cookie: friend.cookie } });
    expect(seen.status).toBe(200);
  });
});
