import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../app.js";
import { cleanupCatCarePlayers, newCatCarePlayer, type CatResponse } from "./routes.e2e.helpers.js";

type Request = { method: string; path: string; json?: object; form?: boolean };

function send(cookie: string | null, { method, path, json, form }: Request) {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  if (json) headers["content-type"] = "application/json";
  let body: FormData | string | undefined = json ? JSON.stringify(json) : undefined;
  if (form) {
    body = new FormData();
    body.set("photo", new File([new Uint8Array([1, 2, 3])], "photo.jpg", { type: "image/jpeg" }));
  }
  return app.request(`/api/v1/cat-care${path}`, { method, headers, ...(body ? { body } : {}) });
}

describe("cat-care caregiver check on cat and AI routes", () => {
  afterAll(cleanupCatCarePlayers);

  it("answers 401 without a session and 404 to a stranger on all cat and AI routes", async () => {
    const owner = await newCatCarePlayer();
    const stranger = await newCatCarePlayer();
    const created = await send(owner.cookie, { method: "POST", path: "/cats", json: { name: "Shared Check Cat" } });
    const cat = `/cats/${((await created.json()) as CatResponse).id}`;
    const email = owner.profile.email;

    const anonymousOnly: Request[] = [
      { method: "POST", path: "/cats", json: { name: "Nobody Cat" } },
      { method: "GET", path: "/cats" },
    ];
    const catScoped: Request[] = [
      { method: "GET", path: cat },
      { method: "PATCH", path: cat, json: { name: "Taken" } },
      { method: "DELETE", path: cat },
      { method: "GET", path: `${cat}/players` },
      { method: "POST", path: `${cat}/players`, json: { email } },
      { method: "DELETE", path: `${cat}/players/me` },
      { method: "PUT", path: `${cat}/chip-player`, json: { email } },
      { method: "POST", path: `${cat}/bloodwork-records/recognize`, form: true },
      { method: "POST", path: `${cat}/bloodwork-records/health-advice`, json: { bloodworkRecordIds: [randomUUID()] } },
      { method: "GET", path: `${cat}/bloodwork-records/${randomUUID()}/health-advice` },
      { method: "POST", path: `${cat}/conversations` },
      { method: "GET", path: `${cat}/conversations` },
      { method: "GET", path: `${cat}/conversations/${randomUUID()}/messages` },
      { method: "POST", path: `${cat}/conversations/${randomUUID()}/messages`, json: { content: "hi" } },
      { method: "GET", path: `${cat}/bloodwork-jobs/${randomUUID()}` },
    ];

    for (const request of [...anonymousOnly, ...catScoped]) {
      const res = await send(null, request);
      expect(res.status, `${request.method} ${request.path}`).toBe(401);
      expect(await res.json(), `${request.method} ${request.path}`).toEqual({ error: "unauthorized" });
    }
    for (const request of catScoped) {
      const res = await send(stranger.cookie, request);
      expect(res.status, `${request.method} ${request.path}`).toBe(404);
      expect(await res.json(), `${request.method} ${request.path}`).toEqual({ error: "not_found" });
    }
  });

  it("keeps the membership lookup of the route files in route-shared.ts only", () => {
    const dir = fileURLToPath(new URL(".", import.meta.url));
    const routeFiles = readdirSync(dir).filter((name) => /(^|-)routes?(-shared)?\.ts$/.test(name));
    expect(routeFiles).toContain("ai-routes.ts");
    expect(routeFiles).toContain("cat-routes.ts");
    const callers = routeFiles.filter((name) => readFileSync(`${dir}${name}`, "utf8").includes("isCatMember"));
    expect(callers).toEqual(["route-shared.ts"]);
  });
});
