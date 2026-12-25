"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Mountain as M } from "@/lib/mountain";
import { findLift, LIFTS, nickname, placeFromSlug, placeName, placeSlug, type LiftId, type Unit } from "@/lib/places";
import type { SyncState } from "@/lib/sync";
import { ask, failed } from "./ask";
import { Hills } from "./Hills";
import { Under } from "./Place";
import { Plate, shapeOf, isLandmark } from "./Plate";
import { Range } from "./Range";

type Reading = { say: string; act?: "connect" | "again" } | null;
const AHEAD = 3;

function firstLift(m: M): LiftId {
  const ready = m.letters.find((l) => l.ready && !l.opened);
  if (ready) return ready.lift;
  const count = (id: LiftId) => { const at = m.highest[id]; return at === undefined ? 0 : findLift(id)!.places.filter((p) => p.kg <= at).length; };
  return [...LIFTS].sort((a, b) => count(b.id) - count(a.id))[0]!.id;
}

export function Mountain({ initial, unit, connected, start }: { initial: M; unit: Unit; connected: boolean; start?: { lift: LiftId; kg: number } }) {
  const [m, setM] = useState(initial);
  const [liftId, setLift] = useState<LiftId>(start?.lift ?? firstLift(initial));
  const [picked, setPicked] = useState(Boolean(start));
  const [open, setOpen] = useState<number | null>(start?.kg ?? null);
  const [all, setAll] = useState(false);
  const [reading, setReading] = useState<Reading>(connected ? (initial.read ? null : { say: "Reading your history" }) : { say: "Cairn is not connected to Hevy any more, so your books are closed. What you wrote is kept for 30 days.", act: "connect" });
  const [checking, setChecking] = useState(false);
  const busy = useRef(false);
  const wanted = useRef(false);

  const look = useCallback(async (now: boolean) => {
    if (!connected) return;
    if (now) setChecking(true);
    // A tap while we are already looking is remembered, never dropped.
    if (busy.current) { wanted.current ||= now; return; }
    busy.current = true;
    for (;;) {
      const r = await ask<SyncState & { mountain: M }>("sync", { now });
      if (failed(r)) { setReading({ say: r.signedOut ? r.problem : "No signal just now. This is your mountain from last time.", act: r.signedOut ? "connect" : "again" }); break; }
      setM(r.mountain);
      if (r.state === "reading") { setReading({ say: r.pages ? `Reading your history, page ${Math.min(r.page, r.pages)} of ${r.pages}` : "Reading your history" }); await new Promise((ok) => setTimeout(ok, 250)); continue; }
      if (r.state === "waiting") setReading({ say: "Many people are arriving at once and Hevy asked us to slow down. Your place is saved. Come back in five minutes.", act: "again" });
      else if (r.state === "unreachable") setReading({ say: "Hevy is not answering. This is your mountain from last time.", act: "again" });
      else if (r.state === "disconnected") setReading({ say: "Hevy says Cairn is not connected any more.", act: "connect" });
      else setReading(null);
      break;
    }
    busy.current = false;
    if (wanted.current) { wanted.current = false; return void lookAgain.current(true); }
    setChecking(false);
  }, [connected]);
  const lookAgain = useRef(look);
  lookAgain.current = look;

  useEffect(() => {
    void look(false);
    const back = () => { if (document.visibilityState === "visible") void look(false); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [look]);
  // Until someone chooses a lift, show the one they have climbed furthest.
  useEffect(() => { if (!picked) setLift(firstLift(m)); }, [m, picked]);
  useEffect(() => {
    const read = () => {
      const [, at, l, p] = location.pathname.split("/");
      const found = at === "at" && l && p ? placeFromSlug(l, p) : undefined;
      if (found) { setLift(found.lift.id); setPicked(true); }
      setOpen(found ? found.place.kg : null);
    };
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, []);

  const lift = findLift(liftId)!;
  const at = m.highest[liftId];
  const count = lift.places.length;
  const been = (kg: number) => at !== undefined && kg <= at;
  const highestIndex = lift.places.findIndex((p) => p.kg === at);
  const openIndex = lift.places.findIndex((p) => p.kg === open);
  const lettersAt = useMemo(() => new Map(lift.places.map((p) => [p.kg, m.letters.filter((l) => l.lift === liftId && l.kg === p.kg)])), [m.letters, lift, liftId]);
  const farthestLetter = Math.max(-1, ...lift.places.map((p, i) => (lettersAt.get(p.kg)!.some((l) => !l.opened) ? i : -1)));
  const shown = all ? count : Math.min(count, Math.max(highestIndex + 1 + AHEAD, openIndex + 1, farthestLetter + 1, 6));
  const rows = lift.places.slice(0, shown).map((place, i) => ({ place, i })).reverse();
  const waiting = new Set(m.letters.filter((l) => l.ready && !l.opened).map((l) => l.lift as string));

  // Bring an opened place up to where there is room to read it.
  useEffect(() => {
    if (open === null) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => {
      const row = document.getElementById(`plate-${open}`)?.closest("li");
      if (row) scrollTo({ top: row.getBoundingClientRect().top + scrollY - 84, behavior: calm ? "instant" : "smooth" });
    }, 60);
    return () => clearTimeout(t);
  }, [open, liftId]);

  const toggle = (kg: number) => {
    const next = open === kg ? null : kg;
    setOpen(next); setPicked(true);
    history.pushState(null, "", next === null ? "/" : `/at/${liftId}/${placeSlug(next)}`);
  };
  const choose = (l: LiftId) => { setLift(l); setPicked(true); setOpen(null); setAll(false); history.replaceState(null, "", "/"); scrollTo({ top: 0, behavior: "instant" }); };

  const ready = m.letters.filter((l) => l.ready && !l.opened);
  const headline = m.places ? `You have been to ${m.places} ${m.places === 1 ? "place" : "places"}.` : !connected || reading?.act === "connect" ? "The mountain is still here." : m.read ? "Your mountain starts here." : "Finding the places you have been.";
  const guide = ready.length ? null
    : !connected || reading ? null
    : !m.places ? "The first place is at the bottom: an empty bar, one finished rep. Until then you can leave a letter for the you who gets there."
    : !m.signed.length ? "Every plate you have reached has a book under it. Slide one away, read, and sign." : null;

  return (
    <main className="scene">
      <Hills />
      <header className="statement">
        <h1>{headline}</h1>
        {reading && <p role="status">{reading.say}{" "}
          {reading.act === "connect" && <a className="button small" href="/connect">Connect Hevy</a>}
          {reading.act === "again" && <button type="button" className="text-button" onClick={() => look(true)}>Try again</button>}</p>}
        {ready.length > 0 && <p>{ready.length === 1 ? `${ready[0]!.toSelf ? "A letter from you" : `A letter from ${ready[0]!.from}`} is ready to open.` : `${ready.length} letters are ready to open.`} <button type="button" className="text-button" onClick={() => { const l = ready[0]!; setLift(l.lift); setPicked(true); setOpen(l.kg); history.pushState(null, "", `/at/${l.lift}/${placeSlug(l.kg)}`); }}>Go to it</button></p>}
        {guide && <p>{guide}</p>}
      </header>

      <section className="stack" aria-label={`${lift.name}, heaviest at the top`} key={liftId}>
        <div className="stack-head">
          <h2>{lift.name}</h2>
          {connected && <button type="button" className="text-button" onClick={() => look(true)} disabled={checking || Boolean(reading && !reading.act)}>{checking ? "Looking" : "I just lifted"}</button>}
        </div>
        {shown < count && <button type="button" className="in-cloud" onClick={() => setAll(true)}>{count - shown} more above</button>}
        <ol>
          {rows.map(({ place, i }) => {
            const isOpen = open === place.kg, { h, rx, dx } = shapeOf(i, shown, isLandmark(lift, place));
            const letters = lettersAt.get(place.kg)!, sealed = letters.some((l) => !l.opened);
            const above = i - Math.max(highestIndex, -1);
            const name = placeName(lift, place, unit), nick = nickname(lift, place);
            return (
              <li key={place.kg} style={{ "--h": h, "--edge": rx + dx, zIndex: i + 1 } as React.CSSProperties} data-open={isOpen || undefined}>
                {sealed && !isOpen && <i className="tucked" />}
                <button type="button" id={`plate-${place.kg}`} className="plate-button" aria-expanded={isOpen} aria-controls={`under-${place.kg}`} onClick={() => toggle(place.kg)}
                  aria-label={`${name}${nick ? `, ${nick.toLowerCase()}` : ""}. ${been(place.kg) ? "You have been here." : "Not reached yet."}${sealed ? " A letter is here." : ""}`}>
                  <Plate lift={lift} place={place} unit={unit} index={i} count={shown} top={i === shown - 1 || i === highestIndex || isOpen || openIndex === i + 1}
                    fog={been(place.kg) ? 0 : Math.min(0.92, 0.72 + above * 0.05)} note={m.signed.includes(`${liftId}/${place.kg}`) ? "signed" : undefined} />
                </button>
                {i === highestIndex && open === null && <span className="you-are-here" data-wide={rx + dx > 118 || undefined}>You are here</span>}
                <div className="drawer" id={`under-${place.kg}`} inert={!isOpen}><div>
                  {isOpen && <Under lift={lift} place={place} unit={unit} been={been(place.kg)} letters={letters} newcomer={!m.signed.length}
                    onChange={() => { void ask<SyncState & { mountain: M }>("sync", { now: false }).then((r) => { if (!failed(r)) setM(r.mountain); }); }} />}
                </div></div>
              </li>);
          })}
        </ol>
      </section>
      <Range lift={liftId} highest={m.highest} waiting={waiting} onPick={choose} />
    </main>
  );
}
