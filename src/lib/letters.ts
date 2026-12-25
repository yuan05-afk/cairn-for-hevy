import { randomUUID } from "node:crypto";
import { asPerson, sqlState } from "./db.ts";
import { findPlace } from "./places.ts";
import { hashToken, newToken, seal, unseal } from "./seal.ts";
import { cleanLine, cleanText } from "./words.ts";

export type LetterDraft = {
  lift: string; kg: number; toSelf: boolean; from: string; to: string; text: string;
  /** Made by the sender's browser, so sending again after a lost signal is the same letter, not a second one. */
  id?: string; link?: string;
};
export type Problem = { problem: string };

export const LETTER_MAX = 4000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK = /^[A-Za-z0-9_-]{32}$/;
const forLetter = (id: string) => `letter:${id}`;

/** Seals a letter. Returns the secret for its link, or none for a letter to yourself. */
export async function leaveLetter(me: string, draft: LetterDraft): Promise<{ id: string; link: string | null } | Problem> {
  const at = findPlace(draft.lift, draft.kg);
  if (!at) return { problem: "Pick a weight on the mountain first." };
  const text = cleanText(draft.text);
  const from = draft.toSelf ? "You" : cleanLine(draft.from);
  const to = draft.toSelf ? "You" : cleanLine(draft.to);
  if (!text) return { problem: "Write something first." };
  if (text.length > LETTER_MAX) return { problem: `Letters hold ${LETTER_MAX} characters. This one has ${text.length}.` };
  if (!to || to.length > 40) return { problem: "Write who it is for, in 40 characters or fewer." };
  if (!from || from.length > 40) return { problem: "Write who it is from, in 40 characters or fewer." };

  const id = draft.id && UUID.test(draft.id) ? draft.id.toLowerCase() : randomUUID();
  const link = draft.toSelf ? null : draft.link && LINK.test(draft.link) ? draft.link : newToken();
  try {
    await asPerson(me, (db) =>
      db.query("select seal_letter($1, $2, $3::smallint, $4, $5, $6, $7, $8)", [
        id, at.lift.id, at.place.kg, from, to, draft.toSelf, link && hashToken(link), seal(forLetter(id), text),
      ]));
  } catch (e) {
    if (sqlState(e) === "CA001") return { problem: "That is 20 letters in a day. The mountain will still be here tomorrow." };
    if (sqlState(e) === "23505" && (await lettersFromMe(me)).some((l) => l.id === id)) return { id, link };
    if (sqlState(e) === "CA002") return { problem: "You have already been here. Leave it somewhere you have not reached yet." };
    throw e;
  }
  return { id, link };
}

export type LinkedLetter = { id: string; lift: string; place_kg: number; from_name: string; to_name: string; taken: boolean; mine: boolean; by_me: boolean };

export async function letterAtLink(me: string | null, link: string): Promise<LinkedLetter | undefined> {
  return asPerson(me, async (db) => (await db.query("select * from letter_at_link($1)", [hashToken(link)])).rows[0]);
}

/** The first person to pick a letter up is the person it is for. */
export const pickUpLetter = (me: string, link: string): Promise<string | null> =>
  asPerson(me, async (db) => (await db.query("select pick_up_letter($1) as id", [hashToken(link)])).rows[0].id);

export type WaitingLetter = { id: string; lift: string; place_kg: number; from_name: string; to_self: boolean; created_at: Date; opened_at: Date | null; told_at: Date | null; ready: boolean };

/** Letters for me. Never includes the text. */
export const lettersForMe = (me: string): Promise<WaitingLetter[]> =>
  asPerson(me, async (db) => (await db.query(
    `select id, lift, place_kg, from_name, to_self, created_at, opened_at, told_at,
            opened_at is not null or i_reached(lift, place_kg) as ready
     from letters where recipient_id = me() order by opened_at nulls first, created_at desc limit 200`)).rows);

export type SentLetter = { id: string; lift: string; place_kg: number; to_name: string; to_self: boolean; created_at: Date; picked_up: boolean; told_at: Date | null };
export const lettersFromMe = (me: string): Promise<SentLetter[]> =>
  asPerson(me, async (db) => (await db.query("select * from sent_letters()")).rows);

/** Opens a letter. Returns nothing at all unless the database agrees the person has been there. */
export async function openLetter(me: string, id: string): Promise<{ text: string; from: string } | undefined> {
  return asPerson(me, async (db) => {
    const { rows } = await db.query(
      "select l.from_name, c.sealed from letters l join letter_contents c on c.letter_id = l.id where l.id = $1", [id]);
    if (!rows[0]) return undefined;
    await db.query("update letters set opened_at = now() where id = $1 and opened_at is null", [id]);
    return { text: unseal(forLetter(id), rows[0].sealed), from: rows[0].from_name };
  });
}

/** Tell the sender it was opened. Only ever by the reader's own choice. */
export const tellSender = (me: string, id: string): Promise<boolean> =>
  asPerson(me, async (db) =>
    ((await db.query("update letters set told_at = now() where id = $1 and opened_at is not null and told_at is null", [id])).rowCount ?? 0) > 0);

export const burnLetter = (me: string, id: string): Promise<boolean> =>
  asPerson(me, async (db) => (await db.query("select burn_letter($1) as ok", [id])).rows[0].ok);

export async function reportLetter(me: string, id: string, reason: string): Promise<boolean> {
  return asPerson(me, async (db) => {
    // Only the reader can hand a letter to us, and only once they can read it themselves.
    const { rows } = await db.query("select sealed from letter_contents where letter_id = $1", [id]);
    const { rowCount } = await db.query("select from letters where id = $1", [id]);
    if (!rowCount) return false;
    const evidence = rows[0] ? seal(`report:${id}`, unseal(forLetter(id), rows[0].sealed)) : null;
    await db.query(
      "insert into reports (reporter_id, letter_id, reason, evidence) values (me(), $1, $2, $3) on conflict do nothing",
      [id, cleanLine(reason).slice(0, 500) || "No reason given", evidence]);
    return true;
  });
}

export const blockSender = (me: string, id: string): Promise<boolean> =>
  asPerson(me, async (db) => (await db.query("select block_sender($1) as ok", [id])).rows[0].ok);
