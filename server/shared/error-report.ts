import * as Sentry from "@sentry/node";
import { waitUntil } from "@vercel/functions";
import type { Context } from "hono";
import { matchedRoutes } from "hono/route";
import { env } from "./env.js";
import { exceptionChain } from "./error-scrub.js";

const FLUSH_TIMEOUT_MS = 2000;
const APP_TAG = "cat-care";

let initialized = false;

function initialize(dsn: string) {
  if (initialized) return;
  Sentry.init({
    dsn,
    environment: env.VERCEL_ENV || env.NODE_ENV || "development",
    release: env.VERCEL_GIT_COMMIT_SHA || undefined,
    defaultIntegrations: false,
    integrations: [],
    includeServerName: false,
    sendClientReports: false,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
      frameContextLines: 0,
      queues: false,
      genAI: { inputs: false, outputs: false },
    },
  });
  initialized = true;
}

function routePattern(c: Context) {
  const endpoint = matchedRoutes(c).find((matched) => !matched.path.includes("*"));
  const path = endpoint?.path ?? c.req.routePath;
  return path.replace(/:(\w+)(\{[^}]*\})?\??/g, "{$1}");
}

export function reportError(c: Context, error: Error, status: number) {
  if (!env.SENTRY_DSN) return;

  try {
    initialize(env.SENTRY_DSN);
    const route = routePattern(c);
    Sentry.captureEvent({
      exception: { values: exceptionChain(error) },
      level: "error",
      transaction: `${c.req.method} ${route}`,
      tags: { app: APP_TAG, method: c.req.method, route, status_code: String(status) },
    });
    waitUntil(Sentry.flush(FLUSH_TIMEOUT_MS));
  } catch {
    return;
  }
}
