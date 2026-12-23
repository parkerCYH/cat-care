import type { Context } from "hono";
import { auth, parkerAuthUrl } from "./auth.js";

export { auth, AUTH_BASE_PATH } from "./auth.js";

export async function readPlayerId(c: Context): Promise<string | null> {
  const { response, headers } = await auth.api.getSession({ headers: c.req.raw.headers, returnHeaders: true });
  for (const cookie of headers.getSetCookie()) c.header("set-cookie", cookie, { append: true });
  return response?.user.id ?? null;
}

export async function loginServiceReachable() {
  try {
    await fetch(`${parkerAuthUrl()}/userinfo`, { signal: AbortSignal.timeout(5000) });
    return true;
  } catch {
    return false;
  }
}
export { findPlayerByEmail, findPlayerById } from "./player.js";
