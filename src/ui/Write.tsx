"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { findLift, LIFTS, placeName, type LiftId, type Unit } from "@/lib/places";
import { ask, failed } from "./ask";
import { isLandmark, Plate, shapeOf } from "./Plate";
import { Sealing } from "./Stone";

const randomLink = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replaceAll("+", "-").replaceAll("/", "_");
export const linkOf = (secret: string) => `${location.origin}/l/${secret}`;
export const keptLinks = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem("letter-links") ?? "{}"); } catch { return {}; } };

/** Sends or copies a link. Phones get their own share sheet. */
export function ShareLink({ secret, to }: { secret: string; to: string }) {
  const [said, setSaid] = useState("");
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(Boolean(navigator.share)), []);
  const copy = async () => { try { await navigator.clipboard.writeText(linkOf(secret)); setSaid("Link copied."); } catch { setSaid("Copying did not work. Press and hold the link instead."); } };
  return (
    <div className="share">
      <div className="row">
        {canShare && <button type="button" className="button" onClick={() => navigator.share({ title: "Something was left for you", url: linkOf(secret) }).catch(() => {})}>Send the link to {to}</button>}
        <button type="button" className={canShare ? "text-button" : "button"} onClick={copy}>Copy the link</button>
      </div>
      <p role="status" className="quiet">{said}</p>
    </div>
  );
}

export function Write({ unit, lift: startLift, kg: startKg }: { unit: Unit; lift: LiftId; kg: number }) {
  const [toSelf, setToSelf] = useState(false);
  const [liftId, setLift] = useState<LiftId>(startLift);
  const [kg, setKg] = useState(startKg);
  const [f, setF] = useState({ to: "", from: "", text: "" });
  const [problem, setProblem] = useState("");
  const [state, setState] = useState<"writing" | "sealing" | "sealed">("writing");
  // The same letter keeps the same id and link however often a bad signal makes us send it.
  const ticket = useRef<{ id: string; link: string } | null>(null);
  const ids = useId();
  const lift = findLift(liftId)!;
  const place = lift.places.find((p) => p.kg === kg) ?? lift.places[0]!;
  const at = placeName(lift, place, unit);

  useEffect(() => { try { const d = sessionStorage.getItem("letter-draft"); if (d) setF((v) => ({ ...v, ...JSON.parse(d) })); const n = localStorage.getItem("signs-as"); if (n) setF((v) => ({ ...v, from: v.from || n })); } catch { /* private window */ } }, []);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => { const next = { ...v, [k]: e.target.value }; try { sessionStorage.setItem("letter-draft", JSON.stringify(next)); } catch { /* private window */ } return next; });

  const sealIt = async (e: React.FormEvent) => {
    e.preventDefault(); if (state !== "writing") return;
    setProblem(""); setState("sealing");
    ticket.current ??= { id: crypto.randomUUID(), link: randomLink() };
    const r = await ask<{ id: string; link: string | null }>("leave", { lift: lift.id, kg: place.kg, toSelf, from: toSelf ? "" : f.from, to: toSelf ? "" : f.to, text: f.text, ...ticket.current });
    if (failed(r)) { if (!r.lost) ticket.current = null; setState("writing"); return setProblem(r.problem); }
    try { sessionStorage.removeItem("letter-draft"); if (r.link) localStorage.setItem("letter-links", JSON.stringify({ ...keptLinks(), [r.id]: r.link })); } catch { /* private window */ }
    setState("sealed");
  };

  const where = `${at.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} on the ${lift.name.toLowerCase()}`;
  return (
    <div className="desk" data-state={state}>
      <h1>{state === "sealed" ? "Sealed." : "Leave a letter"}</h1>
      {state === "sealed" ? <Sealing text={f.text} to={toSelf ? "Me" : f.to} /> : <form onSubmit={sealIt} className="paper-form" data-sealing={state === "sealing" || undefined}>
        <fieldset className="who"><legend>Who is it for?</legend>
          <label><input type="radio" name="who" checked={!toSelf} onChange={() => setToSelf(false)} /> Someone else</label>
          <label><input type="radio" name="who" checked={toSelf} onChange={() => setToSelf(true)} /> Me, when I get there</label>
        </fieldset>
        <div className="pair">
          <div><label htmlFor={`${ids}l`}>Lift</label><select id={`${ids}l`} value={liftId} onChange={(e) => { const l = findLift(e.target.value)!; setLift(l.id); if (!l.places.some((p) => p.kg === kg)) setKg((l.places.find((p) => p.kg >= 0) ?? l.places[0]!).kg); }}>{LIFTS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
          <div><label htmlFor={`${ids}w`}>Weight</label><select id={`${ids}w`} value={place.kg} onChange={(e) => setKg(Number(e.target.value))}>{lift.places.map((p) => <option key={p.kg} value={p.kg}>{placeName(lift, p, unit)}</option>)}</select></div>
        </div>
        {!toSelf && <div className="pair">
          <div><label htmlFor={`${ids}to`}>To</label><input id={`${ids}to`} required maxLength={40} autoComplete="off" value={f.to} onChange={set("to")} /></div>
          <div><label htmlFor={`${ids}from`}>From</label><input id={`${ids}from`} required maxLength={40} autoComplete="nickname" value={f.from} onChange={set("from")} /></div>
        </div>}
        <div className="desk-plate" aria-hidden="true"><Plate key={`${liftId}${place.kg}`} s={{ ...shapeOf(1, 7, isLandmark(lift, place)), dx: 0 }} label={at} eager /></div>
        <div className="paper"><label htmlFor={`${ids}t`}>Your letter</label>
        <textarea id={`${ids}t`} className="hand hand-1" rows={7} required maxLength={4000} value={f.text} onChange={set("text")} /></div>
        <p className="quiet">{toSelf
          ? <>Once it is sealed you cannot read it either, until your log shows {at.toLowerCase()} on the {lift.name.toLowerCase()}.</>
          : <>You get a link to send. The first person who opens it and connects Hevy is the one it is for. They see the names and the weight at once, and your words only when their log shows the lift. You will not see their training.</>}</p>
        {problem && <p role="alert" className="problem">{problem}</p>}
        <button className="button" disabled={state !== "writing"}>{state === "sealing" ? "Sealing" : "Seal the letter"}</button>
      </form>}
      {state === "sealed" && <div className="after" role="status">
        <p>{toSelf ? `It is waiting for you at ${where}.` : `It is waiting for ${f.to} at ${where}. Send them the link, and nothing more happens until they lift it.`}</p>
        {!toSelf && <ShareLink secret={ticket.current!.link} to={f.to} />}
        <p className="row"><Link className="text-button" href="/">Back to the mountain</Link><Link className="text-button" href="/letters">See your letters</Link></p>
      </div>}
    </div>
  );
}
