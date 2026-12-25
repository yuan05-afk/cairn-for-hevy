import { asPerson } from "./db";
import { lettersForMe } from "./letters";
import { LIFTS, NOWHERE, type LiftId } from "./places";
import { totalPlaces } from "./reach";

export type Highest = Partial<Record<LiftId, number>>;
export type LetterHere = { id: string; lift: LiftId; kg: number; from: string; toSelf: boolean; ready: boolean; opened: boolean; told: boolean };
export type Mountain = { highest: Highest; places: number; signed: string[]; letters: LetterHere[]; read: boolean };

export async function mountainOf(me: string): Promise<Mountain> {
  const [mine, letters] = await Promise.all([
    asPerson(me, async (db) => ({
      top: (await db.query("select lift, max(place_kg)::int as kg from marks group by lift")).rows as { lift: LiftId; kg: number }[],
      signed: (await db.query("select lift, place_kg from notes where author_id = me() and not lapsed")).rows as { lift: string; place_kg: number }[],
      read: Boolean((await db.query("select finished_at from syncs")).rows[0]?.finished_at),
    })),
    lettersForMe(me),
  ]);
  const known = new Set<string>(LIFTS.map((l) => l.id));
  const highest: Highest = Object.fromEntries(mine.top.filter((t) => known.has(t.lift) && t.kg !== NOWHERE).map((t) => [t.lift, t.kg]));
  return {
    highest, places: totalPlaces(highest), read: mine.read,
    signed: mine.signed.map((s) => `${s.lift}/${s.place_kg}`),
    letters: letters.map((l) => ({ id: l.id, lift: l.lift as LiftId, kg: l.place_kg, from: l.from_name, toSelf: l.to_self, ready: l.ready, opened: Boolean(l.opened_at), told: Boolean(l.told_at) })),
  };
}
