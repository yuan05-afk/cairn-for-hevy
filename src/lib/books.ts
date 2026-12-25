import { asPerson, asWorker, sqlState } from "./db.ts";
import type { Problem } from "./letters.ts";
import { findPlace } from "./places.ts";
import { screen } from "./screen.ts";
import { unseal } from "./seal.ts";
import { cleanLine, cleanText } from "./words.ts";

export const NOTE_MAX = 280;
export type Note = { id: string; signed_as: string; body: string; created_at: Date; mine: boolean; status: "shown" | "waiting" | "refused" };
export type Book = { open: false } | { open: true; notes: Note[]; mine: Note | null };

/** The book at a place. Closed books say nothing about what is inside. */
export const readBook = (me: string, lift: string, kg: number): Promise<Book> =>
  asPerson(me, async (db) => {
    if (!(await db.query("select i_reached($1, $2::smallint) as yes", [lift, kg])).rows[0].yes) return { open: false };
    // Two questions, so the first can walk the index and the row rule runs on 200 notes, not on all of them.
    const shown = (await db.query(
      `select id, signed_as, body, created_at, status, author_id is not distinct from me() as mine from notes
       where lift = $1 and place_kg = $2 and status = 'shown' and not lapsed order by created_at desc, id limit 200`, [lift, kg])).rows as Note[];
    const mine = (await db.query(
      `select id, signed_as, body, created_at, status, true as mine from notes
       where author_id = me() and lift = $1 and place_kg = $2 and not lapsed`, [lift, kg])).rows[0] as Note | undefined;
    const notes = mine && !shown.some((n) => n.id === mine.id) ? [...shown, mine].sort((a, b) => +b.created_at - +a.created_at) : shown;
    return { open: true, notes, mine: mine ?? null };
  });

/** Signs a book. Everyone who has been here will see the note and the name, and so that this person has been here. */
export async function signBook(me: string, lift: string, kg: number, name: string, text: string): Promise<Note | Problem> {
  if (!findPlace(lift, kg)) return { problem: "There is no book here." };
  const signedAs = cleanLine(name), body = cleanText(text).replace(/\n{2,}/g, "\n");
  if (!body) return { problem: "Write something first." };
  if (body.length > NOTE_MAX) return { problem: `There is room for ${NOTE_MAX} characters. This has ${body.length}.` };
  if (!signedAs || signedAs.length > 40) return { problem: "Sign with a name, in 40 characters or fewer." };
  const v = screen(signedAs, body);
  if (v.verdict === "no") return { problem: v.why };
  try {
    return await asPerson(me, async (db) => (await db.query(
      `insert into notes (author_id, lift, place_kg, signed_as, body, status) values (me(), $1, $2, $3, $4, $5)
       returning id, signed_as, body, created_at, status, true as mine`,
      [lift, kg, signedAs, body, v.verdict === "yes" ? "shown" : "waiting"])).rows[0]);
  } catch (e) {
    if (sqlState(e) === "23505") return { problem: "You have already signed this book. Take your note out to write another." };
    if (sqlState(e) === "42501") return { problem: "This book opens once your log shows you have been here." };
    throw e;
  }
}

export const takeDown = (me: string, id: string): Promise<boolean> =>
  asPerson(me, async (db) => ((await db.query("delete from notes where id = $1 and author_id = me()", [id])).rowCount ?? 0) > 0);

export const reportNote = (me: string, id: string, why: string): Promise<boolean> =>
  asPerson(me, async (db) => (await db.query("select report_note($1, $2) as ok", [id, cleanLine(why).slice(0, 500) || "No reason given"])).rows[0].ok);

export const blockAuthor = (me: string, id: string): Promise<boolean> =>
  asPerson(me, async (db) => (await db.query("select block_author($1) as ok", [id])).rows[0].ok);

export type MyNote = Note & { lift: string; place_kg: number; lapsed: boolean };
export const myNotes = (me: string): Promise<MyNote[]> =>
  asPerson(me, async (db) => (await db.query(
    "select id, lift, place_kg, signed_as, body, created_at, status, lapsed, true as mine from notes where author_id = me() order by created_at desc")).rows);

// For the keeper of the books. Callers check who is asking.

export type Waiting = { id: string; lift: string; place_kg: number; signed_as: string; body: string; created_at: Date; reasons: string[] };
export type LetterReport = { id: string; reason: string; created_at: Date; text: string | null };

export const forKeeper = (): Promise<{ notes: Waiting[]; letters: LetterReport[] }> => asWorker(async (db) => {
  const notes = (await db.query(
    `select n.id, n.lift, n.place_kg, n.signed_as, n.body, n.created_at,
            coalesce(array_agg(r.reason) filter (where r.closed_at is null and r.id is not null), '{}') as reasons
     from notes n left join reports r on r.note_id = n.id
     group by n.id having n.status = 'waiting' or bool_or(r.id is not null and r.closed_at is null) order by n.created_at limit 200`)).rows;
  const letters = (await db.query(
    "select id, letter_id, reason, created_at, evidence from reports where letter_id is not null and closed_at is null order by created_at limit 200")).rows;
  return { notes, letters: letters.map((r) => ({ id: r.id, reason: r.reason, created_at: r.created_at, text: r.evidence && unseal(`report:${r.letter_id}`, r.evidence) })) };
});

export const decideNote = (id: string, keep: boolean) => asWorker(async (db) => {
  await db.query("update notes set status = $2 where id = $1", [id, keep ? "shown" : "refused"]);
  await db.query("update reports set closed_at = now() where note_id = $1 and closed_at is null", [id]);
});
/** Closing a report also destroys the copy of the letter. */
export const closeReport = (id: string) => asWorker((db) => db.query("update reports set closed_at = now(), evidence = null where id = $1", [id]));
