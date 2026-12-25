/**
 * Reads someone's Hevy history into marks.
 *
 * First time: every page, a few at once, saving as we go. After that: only what changed.
 * One runner per person at a time (a lease), and all of us share one request budget.
 */
import { accessToken } from "./account.ts";
import { asWorker, workerAtOnce, type Db } from "./db.ts";
import { eventPage, HevyError, weightUnit, workoutPage, type HevyEvent } from "./hevy.ts";
import { findLift, NOWHERE } from "./places.ts";
import { marksOf, placeReached, type HevyWorkout, type Prefs } from "./reach.ts";

const AT_ONCE = 4;
const LEASE_SECONDS = 45;
const WINDOW_SECONDS = 300;
/** Of Hevy's 1,000. The rest is for sign-ins and for anything we did not count. */
const PER_WINDOW = 900;
/** Hevy's clock and ours may disagree a little. */
const OVERLAP_MS = 5 * 60_000;
const MANY_EVENT_PAGES = 60;

export type SyncState =
  | { state: "done"; pages: number }
  | { state: "reading"; page: number; pages: number | null }
  | { state: "waiting"; page: number; pages: number | null } // over the limit, progress saved
  | { state: "unreachable" }
  | { state: "disconnected" };

type Row = { phase: "import" | "current"; next_page: number; page_count: number | null; started_at: Date; since: Date | null; restarts: number; finished_at: Date | null };

/** All of us share this one row, so it is taken and let go in a single trip. */
const takeCalls = async (n: number): Promise<number> =>
  (await workerAtOnce<{ n: number }>(`select take_hevy_calls(${Math.trunc(n)}, ${PER_WINDOW}, ${WINDOW_SECONDS}) as n`))[0]!.n;

async function save(db: Db, personId: string, workouts: HevyWorkout[], gone: string[], prefs: Prefs) {
  const ids = [...gone, ...workouts.map((w) => w.id)];
  if (!ids.length) return;
  // Replace, never add to: an edited workout proves only what it says now.
  await db.query("delete from marks where person_id = $1 and workout_id = any($2)", [personId, ids]);
  const rows = workouts.flatMap((w) => marksOf(w, prefs).map((m) => ({ w: w.id, at: validDate(w.start_time), ...m })));
  if (!rows.length) return;
  await db.query(
    `insert into marks (person_id, workout_id, lift, place_kg, load_kg, done_at)
     select $1, * from unnest($2::text[], $3::text[], $4::smallint[], $5::float8[], $6::timestamptz[])
     on conflict (person_id, workout_id, lift) do nothing`,
    [personId, rows.map((r) => r.w), rows.map((r) => r.lift), rows.map((r) => r.place), rows.map((r) => r.loadKg), rows.map((r) => r.at)]);
}

const validDate = (s: string | null | undefined) => (s && !Number.isNaN(Date.parse(s)) ? new Date(s) : null);

/** Works for up to `forMs`, then says how far it got. Call again to go on. */
export async function sync(personId: string, { forMs = 8000, ifOlderThanMs = 0 } = {}): Promise<SyncState> {
  const deadline = Date.now() + forMs;
  const start = await asWorker(async (db) => {
    const got = await db.query(
      `update syncs set lease_until = now() + make_interval(secs => $2)
       where person_id = $1 and (lease_until is null or lease_until < now())
         and (phase = 'import' or finished_at is null or finished_at < now() - make_interval(secs => $3))
       returning *`, [personId, LEASE_SECONDS, ifOlderThanMs / 1000]);
    const row: Row | undefined = got.rows[0] ?? (await db.query("select * from syncs where person_id = $1", [personId])).rows[0];
    const prefs: Prefs | undefined = (await db.query("select unit, dumbbells from people where id = $1", [personId])).rows[0];
    return { mine: Boolean(got.rowCount), row, prefs };
  });
  if (!start.row || !start.prefs) return { state: "disconnected" };
  if (!start.mine) return describe(start.row);

  const row = start.row;
  let prefs = start.prefs;
  let calls = 0;
  try {
    let token = await accessToken(personId);
    /** Asks Hevy, and if the token is turned away, once more with a new one. */
    const withToken = async <T>(call: (t: string) => Promise<T>): Promise<T> => {
      const used = token; // several pages may be turned away together: each names the token it used
      try { return await call(used); } catch (e) {
        if (!(e instanceof HevyError) || e.trouble !== "expired") throw e;
        token = await accessToken(personId, { rejected: used });
        if (!(await takeCalls(1))) throw new HevyError("busy", "our own limit");
        return call(token);
      }
    };
    const spend = async (n: number) => {
      const got = await takeCalls(n);
      if (!got) throw new HevyError("busy", "our own limit");
      calls += got;
      return got;
    };

    if (row.phase === "current" && row.finished_at && Date.now() - row.finished_at.getTime() > 12 * 3600_000) {
      await spend(1);
      const unit = await withToken(weightUnit);
      if (unit !== prefs.unit) { prefs = { ...prefs, unit }; await changePrefs(personId, { unit }); }
    }

    while (row.phase === "import") {
      if (Date.now() > deadline) return describe(row);
      const left = row.page_count === null ? 1 : row.page_count - row.next_page + 1;
      if (row.page_count !== null && left <= 0) {
        await finishImport(personId, row);
        break;
      }
      const n = await spend(Math.min(AT_ONCE, left));
      const results = await Promise.all(Array.from({ length: n }, (_, i) => withToken((t) => workoutPage(row.next_page + i, t))));
      row.page_count = Math.max(...results.map((r) => r.pages));
      row.next_page += n;
      await asWorker(async (db) => {
        await save(db, personId, results.flatMap((r) => r.workouts), [], prefs);
        await db.query("update syncs set next_page = $2, page_count = $3, lease_until = now() + make_interval(secs => $4) where person_id = $1",
          [personId, row.next_page, row.page_count, LEASE_SECONDS]);
      });
    }

    // What changed since last time. Hevy lists the newest first, so the first word on a workout is the last word.
    const askedAt = new Date();
    const events: HevyEvent[] = [];
    let pages = 1;
    for (let page = 1; page <= pages; ) {
      const n = await spend(Math.min(AT_ONCE, pages - page + 1));
      const results = await Promise.all(Array.from({ length: n }, (_, i) => withToken((t) => eventPage(page + i, row.since!, t))));
      pages = Math.max(...results.map((r) => r.pages));
      events.push(...results.flatMap((r) => r.events));
      page += n;
      if (pages > MANY_EVENT_PAGES) { await startOver(personId); return { state: "reading", page: 1, pages: null }; }
    }
    const updated = new Map<string, HevyWorkout>();
    const deleted = new Set<string>();
    for (const e of events) {
      const id = e.type === "deleted" ? e.id : e.workout?.id;
      if (!id || updated.has(id) || deleted.has(id)) continue;
      if (e.type === "deleted") deleted.add(id); else updated.set(id, e.workout);
    }
    // A workout deleted while we were turning pages moved the rest up by one, and we may have skipped one.
    const shifted = !row.finished_at && row.restarts < 2 &&
      events.some((e) => e.type === "deleted" && (!e.deleted_at || Date.parse(e.deleted_at) >= row.started_at.getTime() - 60_000));

    await asWorker(async (db) => {
      await save(db, personId, [...updated.values()], [...deleted], prefs);
      if (shifted) return;
      await db.query("update syncs set since = $2, finished_at = now() where person_id = $1", [personId, new Date(askedAt.getTime() - OVERLAP_MS)]);
      await db.query("update connections set refused_since = null where person_id = $1", [personId]);
      await db.query("select check_notes($1)", [personId]);
    });
    if (shifted) { await startOver(personId, row.restarts + 1); return { state: "reading", page: 1, pages: null }; }
    return { state: "done", pages: calls };
  } catch (e) {
    if (!(e instanceof HevyError)) throw e;
    if (e.trouble === "busy") {
      if (e.message !== "Hevy busy: our own limit") await asWorker((db) => db.query("select pause_hevy($1)", [WINDOW_SECONDS]));
      return { state: "waiting", page: row.next_page, pages: row.page_count };
    }
    if (e.trouble === "ended" || e.trouble === "refused" || e.trouble === "expired") return { state: "disconnected" };
    return { state: "unreachable" };
  } finally {
    await asWorker((db) => db.query("update syncs set lease_until = null where person_id = $1", [personId]));
  }
}

async function finishImport(personId: string, row: Row) {
  row.phase = "current";
  row.since = new Date(row.started_at.getTime() - OVERLAP_MS);
  await asWorker((db) => db.query("update syncs set phase = 'current', since = $2 where person_id = $1", [personId, row.since]));
}

const startOver = (personId: string, restarts = 0) => asWorker((db) => db.query(
  "update syncs set phase = 'import', next_page = 1, page_count = null, started_at = now(), since = null, finished_at = null, restarts = $2 where person_id = $1",
  [personId, restarts]));

const describe = (row: Row): SyncState =>
  row.phase === "current" && row.finished_at ? { state: "done", pages: 0 } : { state: "reading", page: row.next_page, pages: row.page_count };

/** A new unit or a new way of logging dumbbells moves the marks we already have. */
export async function changePrefs(personId: string, change: Partial<Prefs>) {
  await asWorker(async (db) => {
    const { rows } = await db.query(
      "update people set unit = coalesce($2, unit), dumbbells = coalesce($3, dumbbells) where id = $1 returning unit, dumbbells",
      [personId, change.unit ?? null, change.dumbbells ?? null]);
    if (!rows[0]) return;
    const marks = (await db.query("select workout_id, lift, load_kg from marks where person_id = $1", [personId])).rows;
    const places = marks.map((m) => { const lift = findLift(m.lift); return (lift && placeReached(lift, m.load_kg, rows[0])) ?? NOWHERE; });
    await db.query(
      `update marks m set place_kg = n.place from unnest($2::text[], $3::text[], $4::smallint[]) as n(workout, lift, place)
       where m.person_id = $1 and m.workout_id = n.workout and m.lift = n.lift`,
      [personId, marks.map((m) => m.workout_id), marks.map((m) => m.lift), places]);
    await db.query("select check_notes($1)", [personId]);
  });
}

/** Everyone whose last look at Hevy is oldest, for the daily round. */
export const dueForSync = (limit: number): Promise<string[]> => asWorker(async (db) =>
  (await db.query("select person_id from syncs where finished_at is null or finished_at < now() - interval '20 hours' order by finished_at nulls first limit $1", [limit]))
    .rows.map((r) => r.person_id));
