import { OpenAPIHono } from "@hono/zod-openapi";
import { AUTH_BASE_PATH, auth, loginServiceReachable } from "./modules/auth/index.js";
import { catCareRoutes } from "./modules/cat-care/index.js";
import { env } from "./shared/env.js";
import { errorHandler } from "./shared/error-handler.js";

const app = new OpenAPIHono();

app.onError(errorHandler);

app.get("/api/v1/cat-care/health", (c) => c.json({ status: "ok", commit: env.VERCEL_GIT_COMMIT_SHA ?? null }));

app.get(`${AUTH_BASE_PATH}/service`, async (c) => c.json({ reachable: await loginServiceReachable() }, 200));

app.on(["GET", "POST"], `${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));

app.route("/api/v1/cat-care", catCareRoutes);

app.doc("/openapi.json", { openapi: "3.0.0", info: { title: "cat-care", version: "0.1.0" } });

export default app;
