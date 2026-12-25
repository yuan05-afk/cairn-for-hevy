/** Signing in, staying connected, leaving. */
import { asWorker, type Db } from "./db.ts";
import { HevyError, refresh, tradeCode, weightUnit } from "./hevy.ts";
import { hashToken, newToken, seal, unseal } from "./seal.ts";

const SESSION_DAYS = 60;
const saved = (id: string, kind: "access" | "refresh") => `token:${kind}:${id}`;

async function saveTokens(db: Db, id: string, t: { access_token: string; refresh_token: string; expires_in: number }) {
  await db.query(
    `insert into connections (person_id, access_sealed, refresh_sealed, expires_at)
     values ($1, $2, $3, now() + make_interval(secs => $4))
     on conflict (person_id) do update set access_sealed = excluded.access_sealed, refresh_sealed = excluded.refresh_sealed,
       expires_at = excluded.expires_at, refused_since = null`,
    [id, seal(saved(id, "access"), t.access_token), seal(saved(id, "refresh"), t.refresh_token), t.expires_in]);
}

/** Finishes signing in. Returns the session secret for the cookie. */
export async function connect(code: string): Promise<{ personId: string; session: string }> {
  const t = await tradeCode(code);
  // The unit is a nicety at this moment: the first sync asks again if this fails.
  const unit = await weightUnit(t.access_token).catch(() => null);
  const session = newToken();
  const personId = await asWorker(async (db) => {
    const { rows } = await db.query(
      `insert into people (hevy_id, username, unit) values ($1, $2, coalesce($3, 'kg'))
       on conflict (hevy_id) do update set username = excluded.username, unit = coalesce($3, people.unit), ended_at = null
       returning id`, [t.user_id, t.username ?? null, unit]);
    const id: string = rows[0].id;
    await saveTokens(db, id, t);
    await db.query("insert into syncs (person_id) values ($1) on conflict do nothing", [id]);
    await db.query("insert into sessions values ($1, $2, now() + make_interval(days => $3))", [hashToken(session), id, SESSION_DAYS]);
    return id;
  });
  return { personId, session };
}

/**
 * A working access token. Refresh tokens work once, so the row stays locked while we
 * refresh: a second request waits here and then finds the new token already saved.
 */
export async function accessToken(personId: string, { rejected }: { rejected?: string } = {}): Promise<string> {
  const outcome = await asWorker(async (db) => {
    const { rows } = await db.query("select *, expires_at > now() + interval '60 seconds' as fresh from connections where person_id = $1 for update", [personId]);
    const row = rows[0];
    if (!row) throw new HevyError("ended", "no connection");
    const current = unseal(saved(personId, "access"), row.access_sealed);
    if (row.fresh && current !== rejected) return { token: current };
    try {
      const t = await refresh(unseal(saved(personId, "refresh"), row.refresh_sealed));
      await saveTokens(db, personId, t); // committed before anyone uses it
      return { token: t.access_token };
    } catch (e) {
      if (!(e instanceof HevyError)) throw e;
      if (e.trouble === "ended") await db.query("select end_connection($1)", [personId]);
      if (e.trouble === "refused") await db.query("update connections set refused_since = coalesce(refused_since, now()) where person_id = $1", [personId]);
      return { error: e };
    }
  });
  if (outcome.error) throw outcome.error;
  return outcome.token!;
}

export type Me = { id: string; username: string | null; unit: "kg" | "lbs"; dumbbells: "each" | "both"; hevy_id: string; connected: boolean };

export async function whoHas(session: string | undefined): Promise<Me | null> {
  if (!session) return null;
  return asWorker(async (db) => (await db.query(
    `select p.id, p.username, p.unit, p.dumbbells, p.hevy_id, c.person_id is not null and c.refused_since is null as connected
     from sessions s join people p on p.id = s.person_id left join connections c on c.person_id = p.id
     where s.token_hash = $1 and s.expires_at > now()`, [hashToken(session)])).rows[0] ?? null);
}

export const signOut = (session: string) =>
  asWorker((db) => db.query("delete from sessions where token_hash = $1", [hashToken(session)]));

/** Disconnect and delete. Runs at once, not in a queue. */
export const leave = (personId: string, keep: { notes: boolean; letters: boolean }) =>
  asWorker((db) => db.query("select leave_cairn($1, $2, $3)", [personId, keep.notes, keep.letters]));

/** Daily: finish endings that nobody came back from. */
export const tidy = () => asWorker(async (db) => {
  await db.query("delete from sessions where expires_at < now()");
  await db.query("select end_connection(person_id) from connections where refused_since < now() - interval '7 days'");
  await db.query("select leave_cairn(id, false, true) from people where ended_at < now() - interval '30 days'");
});
