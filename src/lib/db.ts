import pg from "pg";
import { env } from "./env.ts";

export type Db = pg.PoolClient;

const shared = globalThis as unknown as { cairnPool?: pg.Pool };
export const pool = () => {
  if (!shared.cairnPool) {
    shared.cairnPool = new pg.Pool({ connectionString: env.databaseUrl, max: 10, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
    // A dropped idle connection must not take the server down.
    shared.cairnPool.on("error", () => {});
  }
  return shared.cairnPool;
};

async function inRole<T>(role: "cairn_web" | "cairn_worker", person: string, work: (db: Db) => Promise<T>): Promise<T> {
  const db = await pool().connect();
  let broken = false;
  try {
    // One message, not three: every trip to the database is time someone waits.
    await db.query(`begin; set local role ${role}; select set_config('app.person', ${pg.escapeLiteral(person)}, true)`);
    const result = await work(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback").catch(() => { broken = true; });
    throw e;
  } finally {
    db.release(broken);
  }
}

/** Act for one person. The database decides what they may see. Empty id = a visitor. */
export const asPerson = <T>(personId: string | null, work: (db: Db) => Promise<T>) => inRole("cairn_web", personId ?? "", work);

/** Talk to Hevy on people's behalf. Cannot read letters. */
export const asWorker = <T>(work: (db: Db) => Promise<T>) => inRole("cairn_worker", "", work);

/** One worker statement in a single trip, so a row that everyone needs is locked for as short as possible. Takes no outside text. */
export async function workerAtOnce<T extends pg.QueryResultRow>(sql: string): Promise<T[]> {
  const db = await pool().connect();
  let broken = false;
  try {
    const all = await db.query(`begin; set local role cairn_worker; ${sql}; commit`) as unknown as pg.QueryResult<T>[];
    return all[2]!.rows;
  } catch (e) {
    await db.query("rollback").catch(() => { broken = true; });
    throw e;
  } finally {
    db.release(broken);
  }
}

export const sqlState = (e: unknown): string | undefined =>
  typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : undefined;
