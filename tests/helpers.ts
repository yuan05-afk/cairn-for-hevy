import { randomUUID } from "node:crypto";
import pg from "pg";
import { inject } from "vitest";
import { asWorker } from "@/lib/db";

/** Look at the raw database, past every rule. Only for checking results. */
export async function raw<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  const db = new pg.Client({ connectionString: inject("ownerUrl") });
  await db.connect();
  try { return (await db.query(sql, params)).rows as T[]; } finally { await db.end(); }
}

export const person = (unit = "kg"): Promise<string> => asWorker(async (db) =>
  (await db.query("insert into people (hevy_id, username, unit) values ($1, 'someone', $2) returning id", [randomUUID(), unit])).rows[0].id);

export const log = (who: string, lift: string, kg: number, workout: string = randomUUID()): Promise<string> => asWorker(async (db) => {
  await db.query(
    `insert into marks (person_id, workout_id, lift, place_kg, load_kg, done_at) values ($1,$2,$3,$4::smallint,$4::smallint,now())
     on conflict (person_id, workout_id, lift) do update set place_kg = excluded.place_kg, load_kg = excluded.load_kg`, [who, workout, lift, kg]);
  return workout;
});
export const unlog = (who: string, workout: string) =>
  asWorker((db) => db.query("delete from marks where person_id = $1 and workout_id = $2", [who, workout]));
