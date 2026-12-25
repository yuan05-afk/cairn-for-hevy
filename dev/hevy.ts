/**
 * A stand-in for Hevy, for development and tests only. It follows
 * https://developers.hevy.com/authentication, /rate-limits and /openapi.json (read 2026-12-26).
 * Its people and workouts are made up and never leave this computer.
 */
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export type Set = { type?: string; weight_kg?: number | null; reps?: number | null };
export type Workout = { id: string; title: string; start_time: string; end_time: string; updated_at: string; created_at: string; exercises: unknown[] };
type Event = { at: number; body: { type: "updated"; workout: Workout } | { type: "deleted"; id: string; deleted_at: string } };
export type Account = { id: string; username: string; unit: "kg" | "lbs"; about: string; workouts: Workout[]; events: Event[] };

export const ID = {
  squat: ["D04AC939", "Squat (Barbell)"], bench: ["79D0BB3A", "Bench Press (Barbell)"], deadlift: ["C6272009", "Deadlift (Barbell)"],
  press: ["7B8D84E8", "Overhead Press (Barbell)"], row: ["55E6546F", "Bent Over Row (Barbell)"], thrust: ["D57C2EC7", "Hip Thrust (Barbell)"],
  dumbbell: ["3601968B", "Bench Press (Dumbbell)"], legPress: ["C7973E0E", "Leg Press (Machine)"],
  pullUp: ["1B2B1E7C", "Pull Up"], pullUpHelp: ["2C37EC5E", "Pull Up (Assisted)"], pullUpAdded: ["729237D1", "Pull Up (Weighted)"],
} as const;

export const makeWorkout = (at: Date, lifts: Partial<Record<keyof typeof ID, Set[]>>, id: string = randomUUID()): Workout => ({
  id, title: "Workout", start_time: at.toISOString(), end_time: new Date(at.getTime() + 3600_000).toISOString(),
  updated_at: new Date().toISOString(), created_at: at.toISOString(),
  exercises: Object.entries(lifts).map(([k, sets], index) => ({
    index, title: ID[k as keyof typeof ID][1], notes: "", pinned_notes: [], exercise_template_id: ID[k as keyof typeof ID][0], superset_id: null,
    sets: sets!.map((s, i) => ({ index: i, type: "normal", weight_kg: null, reps: null, distance_meters: null, duration_seconds: null, rpe: null, custom_metric: null, ...s })),
  })),
});

export async function startHevy(port: number, { webhookUrl, clientId = "cairn-test", secret = "test-secret", perWindow = 1000 }: { webhookUrl?: string; clientId?: string; secret?: string; perWindow?: number } = {}) {
  const accounts = new Map<string, Account>();
  const codes = new Map<string, { user: string; until: number }>();
  const access = new Map<string, { user: string; until: number }>();
  const refresh = new Map<string, string>();
  const calls: string[] = [];
  const control = { perWindow, accessSeconds: 3600, tokenDelayMs: 0, down: false, badSecret: false, redirect: "", onCall: undefined as undefined | ((path: string) => void) };
  let windowStart = Date.now(), used = 0;

  const issue = (user: string) => {
    const a = randomBytes(18).toString("base64url"), r = randomBytes(18).toString("base64url");
    access.set(a, { user, until: Date.now() + control.accessSeconds * 1000 });
    refresh.set(r, user);
    return { access_token: a, token_type: "Bearer", expires_in: control.accessSeconds, refresh_token: r };
  };
  const send = (res: ServerResponse, status: number, body?: unknown, type = "application/json") => {
    res.writeHead(status, { "content-type": type }); res.end(body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body));
  };
  const bodyOf = async (req: IncomingMessage) => { const parts: Buffer[] = []; for await (const p of req) parts.push(p as Buffer); return Buffer.concat(parts).toString(); };

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url!, `http://localhost:${port}`);
    if (control.down) return send(res, 503, "down", "text/plain");

    if (url.pathname === "/oauth/authorize") {
      const q = url.searchParams;
      if (q.get("client_id") !== clientId) return send(res, 400, "Unknown client", "text/plain");
      const back = (extra: Record<string, string>) => { const u = new URL(q.get("redirect_uri")!); for (const [k, v] of Object.entries({ ...extra, state: q.get("state") ?? "" })) u.searchParams.set(k, v); return u.toString(); };
      const pick = q.get("as");
      if (pick) {
        const code = randomBytes(12).toString("base64url"); codes.set(code, { user: pick, until: Date.now() + 600_000 });
        res.writeHead(302, { location: back({ code }) }); return res.end();
      }
      const item = (a: Account) => `<li><a href="${url.pathname}${url.search}&as=${a.id}">${a.username}</a> ${a.about}</li>`;
      return send(res, 200, `<!doctype html><meta name=viewport content="width=device-width"><title>Stand-in for Hevy</title><body style="font:18px system-ui;max-width:34em;margin:2em auto;padding:0 1em">
        <h1>Stand-in for Hevy</h1><p>This is not Hevy. It is a test page on this computer with made-up accounts.</p><ul style="line-height:2.4">${[...accounts.values()].map(item).join("")}</ul>
        <p><a href="${back({ error: "access_denied" })}">Decline</a></p>`, "text/html");
    }

    if (url.pathname === "/api/token" && req.method === "POST") {
      const form = new URLSearchParams(await bodyOf(req));
      calls.push(`token ${form.get("grant_type")}`);
      if (control.tokenDelayMs) await new Promise((r) => setTimeout(r, control.tokenDelayMs));
      if (control.badSecret || form.get("client_id") !== clientId || form.get("client_secret") !== secret) return send(res, 401, { error: "invalid_client" });
      if (form.get("grant_type") === "authorization_code") {
        const code = codes.get(form.get("code") ?? ""); codes.delete(form.get("code") ?? "");
        if (!code || code.until < Date.now()) return send(res, 400, { error: "invalid_grant" });
        const a = accounts.get(code.user)!;
        return send(res, 200, { ...issue(a.id), user_id: a.id, username: a.username, profile_pic: null });
      }
      const old = form.get("refresh_token") ?? "", user = refresh.get(old);
      refresh.delete(old);
      return user ? send(res, 200, issue(user)) : send(res, 400, { error: "invalid_grant" });
    }

    if (url.pathname.startsWith("/v1/")) {
      if (Date.now() - windowStart > 300_000) { windowStart = Date.now(); used = 0; }
      if (++used > control.perWindow) return send(res, 429);
      calls.push(url.pathname + url.search); control.onCall?.(url.pathname + url.search);
      const t = access.get((req.headers.authorization ?? "").replace(/^Bearer /, ""));
      if (!t || t.until < Date.now()) return send(res, 401, { error: "Unauthorized" });
      const me = accounts.get(t.user)!;
      const page = Number(url.searchParams.get("page") ?? 1), size = Number(url.searchParams.get("pageSize") ?? 10);
      if (url.pathname === "/v1/user/info") return send(res, 200, { data: { id: me.id, username: me.username, name: me.username, weight_unit: me.unit, is_pro: false } });
      if (!(page >= 1) || size > 10) return send(res, 400, { error: "Invalid page size" });
      const cut = <T>(all: T[]) => all.slice((page - 1) * size, page * size);
      if (url.pathname === "/v1/workouts") {
        const all = [...me.workouts].sort((a, b) => b.start_time.localeCompare(a.start_time));
        if (page > 1 && !cut(all).length) return send(res, 404, { error: "Page not found" });
        return send(res, 200, { page, page_count: Math.ceil(all.length / size), workouts: cut(all) });
      }
      if (url.pathname === "/v1/workouts/events") {
        const since = Date.parse(url.searchParams.get("since") ?? "1970-01-01T00:00:00Z");
        const all = me.events.filter((e) => e.at >= since).reverse(); // newest first, also within one millisecond
        return send(res, 200, { page, page_count: Math.ceil(all.length / size), events: cut(all).map((e) => e.body) });
      }
    }
    send(res, 404, { error: "Not found" });
  }

  const server = createServer((req, res) => { handle(req, res).catch((e) => { console.error(e); send(res, 500, "broken", "text/plain"); }); });
  await new Promise<void>((ok, no) => { server.once("error", no); server.listen(port, "127.0.0.1", ok); });

  const hevy = {
    accounts, calls, control,
    resetLimit: () => { used = 0; windowStart = Date.now(); },
    add(username: string, about: string, unit: "kg" | "lbs" = "kg", workouts: Workout[] = [], id: string = randomUUID()): Account {
      const a: Account = { id, username, unit, about, workouts, events: [] };
      accounts.set(id, a); return a;
    },
    codeFor(a: Account) { const code = randomBytes(12).toString("base64url"); codes.set(code, { user: a.id, until: Date.now() + 600_000 }); return code; },
    save(a: Account, w: Workout) {
      a.workouts = [w, ...a.workouts.filter((x) => x.id !== w.id)];
      a.events.push({ at: Date.now(), body: { type: "updated", workout: w } });
    },
    remove(a: Account, id: string) {
      a.workouts = a.workouts.filter((w) => w.id !== id);
      a.events.push({ at: Date.now(), body: { type: "deleted", id, deleted_at: new Date().toISOString() } });
    },
    expireAccess() { for (const t of access.values()) t.until = 0; },
    disconnect(a: Account) {
      for (const [k, t] of access) if (t.user === a.id) access.delete(k);
      for (const [k, u] of refresh) if (u === a.id) refresh.delete(k);
    },
    sign: (raw: string) => "sha256=" + createHmac("sha256", secret).update(raw).digest("hex"),
    async webhook(a: Account, workoutId: string, url = webhookUrl) {
      const raw = JSON.stringify({ type: "workout.created", workoutId, userId: a.id });
      return fetch(url!, { method: "POST", headers: { "content-type": "application/json", "hevy-signature": hevy.sign(raw) }, body: raw });
    },
    stop: () => new Promise<void>((ok) => { server.closeAllConnections(); server.close(() => ok()); }),
  };
  return hevy;
}
