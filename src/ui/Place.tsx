"use client";
/** What lies under a plate: letters first, then the book. */
import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import type { Book, Note } from "@/lib/books";
import type { LetterHere } from "@/lib/mountain";
import { nickname, placeName, placeSlug, type Lift, type Place as PlaceAt, type Unit } from "@/lib/places";
import { ask, failed } from "./ask";
import { Envelope } from "./Scene";
import { Stone } from "./Stone";

const month = (d: Date | string) => new Date(d).toLocaleDateString("en", { month: "long", year: "numeric" });
/** Everyone's writing looks a little different, and the same note always looks the same. */
const hand = (id: string) => `hand hand-${(parseInt(id.slice(0, 6), 16) % 3) + 1}`;

export const WHYS = ["Unkind or hateful", "Sexual", "Pushes people to get hurt", "Spam", "Something else"];

export function Report({ what, onReport, onBlock, blockLabel }: { what: string; onReport: (why: string) => Promise<boolean>; onBlock: () => Promise<boolean>; blockLabel: string }) {
  const [done, setDone] = useState("");
  const [why, setWhy] = useState(WHYS[0]!);
  const pick = useId();
  if (done) return <p className="quiet" role="status">{done}</p>;
  return (
    <details className="report">
      <summary>Report or block</summary>
      <label htmlFor={pick}>What is wrong with this {what}?</label>
      <select id={pick} value={why} onChange={(e) => setWhy(e.target.value)}>{WHYS.map((w) => <option key={w}>{w}</option>)}</select>
      <div className="row">
        <button type="button" className="button small" onClick={async () => setDone((await onReport(why)) ? "Reported. A person will look at it." : "That did not go through. Try again.")}>Report this {what}</button>
        <button type="button" className="text-button" onClick={async () => setDone((await onBlock()) ? "Blocked. You will not see each other here again." : "There is nobody to block here any more.")}>{blockLabel}</button>
      </div>
    </details>
  );
}

function Letter({ letter, at, onOpened }: { letter: LetterHere; at: string; onOpened: () => void }) {
  const [text, setText] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [told, setTold] = useState(letter.told);
  const from = letter.toSelf ? "yourself" : letter.from;

  if (!letter.ready) return (
    <section className="waiting-letter"><Envelope />
      <h3>{letter.toSelf ? "You left something for yourself here" : `${letter.from} left something for you here`}</h3>
      <p>It opens when your Hevy log shows {at}. There is no hurry, and it does not go away.</p>
    </section>
  );
  const open = async () => {
    setBusy(true); setNote("");
    const r = await ask<{ text: string } | { closed: true }>("open", { id: letter.id });
    setBusy(false);
    if (failed(r)) return setNote(r.problem);
    if ("closed" in r) return setNote("This one is still sealed. Your log no longer shows this weight.");
    setText(r.text); onOpened();
  };
  return (
    <section className="letter">
      <h3>{letter.toSelf ? "From you, before you got here" : `From ${letter.from}`}</h3>
      <Stone label={letter.opened ? "Read it again" : `Open the letter from ${from}`} open={text !== undefined} busy={busy} onLift={open}>
        <p className={`${hand(letter.id)} letter-text`}>{text}</p>
      </Stone>
      {note && <p role="alert" className="problem">{note}</p>}
      {text !== undefined && !letter.toSelf && <>
        {told ? <p className="quiet" role="status">{letter.from} knows you opened it.</p> : (
          <div className="tell">
            <p>{letter.from} does not know you got here. That is yours to tell.</p>
            <button type="button" className="button" onClick={async () => { const r = await ask<{ ok: boolean }>("tell", { id: letter.id }); if (failed(r)) setNote(r.problem); else setTold(true); }}>Tell {letter.from} I opened it</button>
          </div>)}
        <Report what="letter" blockLabel={`Block ${letter.from}`}
          onReport={async (why) => { const r = await ask<{ ok: boolean }>("report-letter", { id: letter.id, why }); return !failed(r) && r.ok; }}
          onBlock={async () => { const r = await ask<{ ok: boolean }>("block-sender", { id: letter.id }); return !failed(r) && r.ok; }} />
      </>}
    </section>
  );
}

function SignForm({ lift, place, at, first, newcomer, onSigned }: { lift: Lift; place: PlaceAt; at: string; first: boolean; newcomer: boolean; onSigned: (n: Note) => void }) {
  const draftKey = `note:${lift.id}/${place.kg}`;
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const ids = useId();
  useEffect(() => { try { setText(sessionStorage.getItem(draftKey) ?? ""); setName(localStorage.getItem("signs-as") ?? ""); } catch { /* private window */ } }, [draftKey]);
  const keep = (v: string) => { setText(v); try { sessionStorage.setItem(draftKey, v); } catch { /* private window */ } };
  return (
    <form className="sign" onSubmit={async (e) => {
      e.preventDefault(); if (busy) return;
      setBusy(true); setProblem("");
      const r = await ask<Note>("sign", { lift: lift.id, kg: place.kg, name, text });
      setBusy(false);
      if (failed(r)) return setProblem(r.problem);
      try { sessionStorage.removeItem(draftKey); localStorage.setItem("signs-as", name.trim()); } catch { /* private window */ }
      onSigned(r);
    }}>
      <label htmlFor={`${ids}t`}>{first ? "Leave the first note" : "Leave a note for the next person"}</label>
      <textarea id={`${ids}t`} className="hand hand-1" rows={3} maxLength={280} required value={text} onChange={(e) => keep(e.target.value)} />
      <label htmlFor={`${ids}n`}>Sign as</label>
      <input id={`${ids}n`} maxLength={40} required autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} />
      <p className="quiet">Everyone who has been to {at} will see this note and this name, and so that you have been here. You can take it out whenever you like.</p>
      {newcomer && <p className="quiet">You can lie to the book. You will know.</p>}
      {problem && <p role="alert" className="problem">{problem}</p>}
      <button className="button" disabled={busy}>{busy ? "Signing" : "Sign the book"}</button>
    </form>
  );
}

export function Under({ lift, place, unit, been, letters, newcomer, onChange }: {
  lift: Lift; place: PlaceAt; unit: Unit; been: boolean; letters: LetterHere[]; newcomer: boolean; onChange: () => void;
}) {
  const [book, setBook] = useState<Book>();
  const [problem, setProblem] = useState("");
  const at = placeName(lift, place, unit);
  const spoken = place.kg === 0 ? `a bodyweight ${lift.name.toLowerCase()}` : lift.measure === "body" ? `a ${lift.name.toLowerCase()}, ${at.toLowerCase()}` : at;
  const nick = nickname(lift, place);

  const load = useCallback(async () => {
    setProblem("");
    const r = await ask<Book>("book", { lift: lift.id, kg: place.kg });
    if (failed(r)) setProblem(r.problem); else setBook(r);
  }, [lift.id, place.kg]);
  useEffect(() => { if (been) void load(); }, [been, load]);

  const others = book?.open ? book.notes.filter((n) => !n.mine) : [];
  const mine = book?.open ? book.mine : null;
  const write = `/letters/new?lift=${lift.id}&at=${placeSlug(place.kg)}`;

  return (
    <div className="under">
      <header><h2>{lift.name}, {at.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}</h2>{nick && nick !== at && <p>{nick}</p>}</header>
      {letters.map((l) => <Letter key={l.id} letter={l} at={spoken} onOpened={onChange} />)}

      {!been ? <section className="shut-book"><p>You have not been here yet, so this book is closed.</p></section> : (
        <section className="book">
          {letters.length > 0 && <h3>The book</h3>}
          {problem && <p role="alert" className="problem">{problem} <button type="button" className="text-button" onClick={load}>Open the book again</button></p>}
          {!book && !problem && <p className="quiet">Opening the book</p>}
          {book?.open === false && <p>Your log no longer shows this weight, so the book has closed.</p>}
          {book?.open && !others.length && !mine && <p className="first">You are the first one here.</p>}
          {others.map((n) => (
            <article key={n.id} className="note">
              <p className={hand(n.id)}>{n.body}</p>
              <footer><span>{n.signed_as}, {month(n.created_at)}</span>
                <Report what="note" blockLabel="Block this person"
                  onReport={async (why) => { const r = await ask<{ ok: boolean }>("report-note", { id: n.id, why }); return !failed(r) && r.ok; }}
                  onBlock={async () => { const r = await ask<{ ok: boolean }>("block-author", { id: n.id }); return !failed(r) && r.ok; }} />
              </footer>
            </article>
          ))}
          {mine && (
            <article className="note mine">
              <p className={hand(mine.id)}>{mine.body}</p>
              <footer><span>{mine.signed_as}, {month(mine.created_at)}</span>
                <button type="button" className="text-button" onClick={async () => { const r = await ask<{ ok: boolean }>("take-down", { id: mine.id }); if (failed(r)) setProblem(r.problem); else { await load(); onChange(); } }}>Take my note out</button>
              </footer>
              {mine.status === "waiting" && <p className="quiet">A person will read this before others see it.</p>}
              {mine.status === "refused" && <p className="quiet">This note was not put in the book. You can take it out and write another.</p>}
            </article>)}
          {book?.open && !mine && <SignForm lift={lift} place={place} at={at} first={!others.length} newcomer={newcomer}
            onSigned={(n) => { setBook({ open: true, notes: [n, ...others], mine: n }); onChange(); }} />}
        </section>)}
      <p className="leave-here"><Link className="button quiet-button" href={write}>Leave a letter here</Link></p>
    </div>
  );
}
