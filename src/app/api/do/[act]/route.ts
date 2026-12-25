import { cookies } from "next/headers";
import { leave, signOut, type Me } from "@/lib/account";
import * as books from "@/lib/books";
import { env } from "@/lib/env";
import * as letters from "@/lib/letters";
import { mountainOf } from "@/lib/mountain";
import { cookieRules, isKeeper, SESSION, sessionToken, whoIsHere } from "@/lib/session";
import { changePrefs, sync } from "@/lib/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

class Wrong extends Error {}
type Input = Record<string, unknown>;
const text = (i: Input, k: string, max = 10_000): string => { const v = i[k]; if (typeof v !== "string" || v.length > max) throw new Wrong(k); return v; };
const flag = (i: Input, k: string): boolean => { const v = i[k]; if (typeof v !== "boolean") throw new Wrong(k); return v; };
const whole = (i: Input, k: string): number => { const v = i[k]; if (typeof v !== "number" || !Number.isInteger(v) || Math.abs(v) > 9999) throw new Wrong(k); return v; };
const id = (i: Input): string => { const v = text(i, "id", 36); if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v)) throw new Wrong("id"); return v; };

const acts: Record<string, (me: Me, i: Input) => Promise<unknown>> = {
  sync: async (me, i) => {
    const state = await sync(me.id, { ifOlderThanMs: flag(i, "now") ? 3000 : 30_000 });
    return { ...state, mountain: await mountainOf(me.id) };
  },
  book: (me, i) => books.readBook(me.id, text(i, "lift", 40), whole(i, "kg")),
  sign: (me, i) => books.signBook(me.id, text(i, "lift", 40), whole(i, "kg"), text(i, "name"), text(i, "text")),
  "take-down": async (me, i) => ({ ok: await books.takeDown(me.id, id(i)) }),
  "report-note": async (me, i) => ({ ok: await books.reportNote(me.id, id(i), text(i, "why")) }),
  "block-author": async (me, i) => ({ ok: await books.blockAuthor(me.id, id(i)) }),

  leave: (me, i) => letters.leaveLetter(me.id, {
    lift: text(i, "lift", 40), kg: whole(i, "kg"), toSelf: flag(i, "toSelf"), from: text(i, "from"), to: text(i, "to"),
    text: text(i, "text", 20_000), id: text(i, "id", 36), link: text(i, "link", 64),
  }),
  "pick-up": async (me, i) => ({ ok: Boolean(await letters.pickUpLetter(me.id, text(i, "link", 64))) }),
  open: async (me, i) => (await letters.openLetter(me.id, id(i))) ?? { closed: true },
  tell: async (me, i) => ({ ok: await letters.tellSender(me.id, id(i)) }),
  burn: async (me, i) => ({ ok: await letters.burnLetter(me.id, id(i)) }),
  "report-letter": async (me, i) => ({ ok: await letters.reportLetter(me.id, id(i), text(i, "why")) }),
  "block-sender": async (me, i) => ({ ok: await letters.blockSender(me.id, id(i)) }),

  dumbbells: async (me, i) => { await changePrefs(me.id, { dumbbells: text(i, "as", 4) === "both" ? "both" : "each" }); return { ok: true }; },
  "sign-out": async () => { const s = await sessionToken(); if (s) await signOut(s); return forget(); },
  disconnect: async (me, i) => { await leave(me.id, { notes: flag(i, "keepNotes"), letters: flag(i, "keepLetters") }); return forget(); },

  "keeper-note": async (me, i) => { if (!isKeeper(me)) throw new Wrong("keeper"); await books.decideNote(id(i), flag(i, "keep")); return { ok: true }; },
  "keeper-report": async (me, i) => { if (!isKeeper(me)) throw new Wrong("keeper"); await books.closeReport(id(i)); return { ok: true }; },
};

const forget = async () => { (await cookies()).set(SESSION, "", cookieRules(0)); return { ok: true }; };
const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request, { params }: { params: Promise<{ act: string }> }) {
  // Another site cannot act for a signed-in person.
  if (request.headers.get("origin") !== env.siteUrl) return answer(403, { problem: "That came from another site." });
  const { act } = await params;
  const run = Object.hasOwn(acts, act) ? acts[act] : undefined;
  if (!run) return answer(404, { problem: "There is nothing here." });
  const me = await whoIsHere();
  if (!me) return answer(401, { problem: "You are signed out. Connect Hevy to go on." });
  try {
    const input: unknown = await request.json().catch(() => null);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Wrong("body");
    return answer(200, await run(me, input as Input));
  } catch (e) {
    if (e instanceof Wrong) return answer(400, { problem: "Something in that request was not right." });
    // Never log what people write.
    console.error(`${act} failed`, e instanceof Error ? e.message : "unknown");
    return answer(500, { problem: "That did not work on our side. Nothing was changed. Try again." });
  }
}
