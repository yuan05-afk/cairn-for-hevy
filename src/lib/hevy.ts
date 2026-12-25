/** Everything we say to Hevy. https://developers.hevy.com/authentication, checked 2026-12-26. */
import { env } from "./env.ts";
import type { HevyWorkout } from "./reach.ts";

export type Trouble =
  | "ended" // the person disconnected us, or the token chain is dead
  | "refused" // Hevy said no for a reason we do not recognise
  | "expired" // the access token is not accepted
  | "busy" // over the request limit
  | "missing" // no such page
  | "down"; // no answer, or a broken one

export class HevyError extends Error {
  readonly trouble: Trouble;
  constructor(trouble: Trouble, detail: string) {
    super(`Hevy ${trouble}: ${detail}`);
    this.trouble = trouble;
  }
}

export type Tokens = { access_token: string; refresh_token: string; expires_in: number };
export type FirstTokens = Tokens & { user_id: string; username: string | null };
export type HevyEvent = { type: "updated"; workout: HevyWorkout } | { type: "deleted"; id: string; deleted_at?: string };

export function signInUrl(state: string): string {
  const url = new URL("/oauth/authorize", env.hevyWeb);
  url.search = new URLSearchParams({ client_id: env.hevyClientId, redirect_uri: `${env.siteUrl}/connect/back`, state }).toString();
  return url.toString();
}

async function ask(url: URL, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw new HevyError("down", e instanceof Error ? e.name : "no answer");
  }
}

async function json(res: Response): Promise<any> {
  try { return await res.json(); } catch { throw new HevyError("down", `unreadable answer (${res.status})`); }
}

async function token(form: Record<string, string>): Promise<any> {
  const res = await ask(new URL("/api/token", env.hevyWeb), {
    method: "POST",
    body: new URLSearchParams({ ...form, client_id: env.hevyClientId, client_secret: env.hevyClientSecret }),
  });
  if (res.status === 429) throw new HevyError("busy", "token");
  if (res.status >= 500) throw new HevyError("down", `token ${res.status}`);
  const body = await json(res);
  if (!res.ok) {
    // Only this exact answer means the person is gone. A wrong secret on our side must never delete anyone.
    throw new HevyError(body?.error === "invalid_grant" ? "ended" : "refused", `token ${res.status}`);
  }
  if (typeof body.access_token !== "string" || typeof body.refresh_token !== "string") throw new HevyError("down", "no tokens in answer");
  return { ...body, expires_in: Number(body.expires_in) || 3600 };
}

export async function tradeCode(code: string): Promise<FirstTokens> {
  const t = await token({ grant_type: "authorization_code", code });
  if (typeof t.user_id !== "string" || !t.user_id) throw new HevyError("down", "no user_id in answer");
  return t;
}

export const refresh = (refreshToken: string): Promise<Tokens> => token({ grant_type: "refresh_token", refresh_token: refreshToken });

async function get(path: string, params: Record<string, string>, accessToken: string): Promise<any> {
  const url = new URL(path, env.hevyApi);
  url.search = new URLSearchParams(params).toString();
  const res = await ask(url, { headers: { authorization: `Bearer ${accessToken}`, accept: "application/json" } });
  if (res.ok) return json(res);
  if (res.status === 401 || res.status === 403) throw new HevyError("expired", path);
  if (res.status === 404) throw new HevyError("missing", path);
  if (res.status === 429) throw new HevyError("busy", path);
  throw new HevyError("down", `${path} ${res.status}`);
}

export async function weightUnit(accessToken: string): Promise<"kg" | "lbs"> {
  const body = await get("/v1/user/info", {}, accessToken);
  return body?.data?.weight_unit === "lbs" ? "lbs" : "kg";
}

const PAGE = "10"; // the most Hevy gives

export async function workoutPage(page: number, accessToken: string): Promise<{ pages: number; workouts: HevyWorkout[] }> {
  try {
    const body = await get("/v1/workouts", { page: String(page), pageSize: PAGE }, accessToken);
    return { pages: Number(body.page_count) || 0, workouts: Array.isArray(body.workouts) ? body.workouts : [] };
  } catch (e) {
    // Past the end, or an account with nothing in it.
    if (e instanceof HevyError && e.trouble === "missing") return { pages: page - 1, workouts: [] };
    throw e;
  }
}

export async function eventPage(page: number, since: Date, accessToken: string): Promise<{ pages: number; events: HevyEvent[] }> {
  try {
    const body = await get("/v1/workouts/events", { page: String(page), pageSize: PAGE, since: since.toISOString() }, accessToken);
    return { pages: Number(body.page_count) || 0, events: Array.isArray(body.events) ? body.events : [] };
  } catch (e) {
    if (e instanceof HevyError && e.trouble === "missing") return { pages: page - 1, events: [] };
    throw e;
  }
}
