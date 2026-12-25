"use client";
/** The small working parts of the quiet pages. */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ask, failed } from "./ask";
import { keptLinks, ShareLink } from "./Write";

export function SentActions({ id, to, toSelf, told }: { id: string; to: string; toSelf: boolean; told: boolean }) {
  const [secret, setSecret] = useState<string>();
  const [sure, setSure] = useState(false);
  const [say, setSay] = useState("");
  const router = useRouter();
  useEffect(() => setSecret(keptLinks()[id]), [id]);
  if (told) return null;
  return (
    <div className="sent-actions">
      {!toSelf && (secret ? <ShareLink secret={secret} to={to} /> : <p className="quiet">The link is kept only on the device you wrote this on.</p>)}
      {!sure ? <button type="button" className="text-button" onClick={() => setSure(true)}>Take this letter back</button>
        : <p className="row">Take it back for good? <button type="button" className="button small" onClick={async () => { const r = await ask<{ ok: boolean }>("burn", { id }); if (failed(r)) setSay(r.problem); else if (r.ok) router.refresh(); else setSay("It has already been opened, so it is theirs now."); setSure(false); }}>Yes, destroy it</button><button type="button" className="text-button" onClick={() => setSure(false)}>Keep it there</button></p>}
      {say && <p role="alert" className="problem">{say}</p>}
    </div>
  );
}

export function PickUp({ link, to }: { link: string; to: string }) {
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState("");
  return <>
    <button type="button" className="button" disabled={busy} onClick={async () => {
      setBusy(true); const r = await ask<{ ok: boolean }>("pick-up", { link }); setBusy(false);
      if (failed(r)) setSay(r.problem); else if (!r.ok) setSay("Someone has already picked this letter up."); else location.assign(to);
    }}>{busy ? "Picking it up" : "This is for me"}</button>
    {say && <p role="alert" className="problem">{say}</p>}
  </>;
}

export function Dumbbells({ now }: { now: "each" | "both" }) {
  const [as, setAs] = useState(now);
  const [say, setSay] = useState("");
  const pick = async (v: "each" | "both") => { const was = as; setAs(v); setSay("Saving"); const r = await ask<{ ok: boolean }>("dumbbells", { as: v }); if (failed(r)) { setAs(was); setSay(r.problem); } else setSay("Saved. Your dumbbell places have moved to match."); };
  return (
    <fieldset className="who"><legend>When I log a pair of 20 kg dumbbells, I write</legend>
      <label><input type="radio" name="db" checked={as === "each"} onChange={() => pick("each")} /> 20, the weight in each hand</label>
      <label><input type="radio" name="db" checked={as === "both"} onChange={() => pick("both")} /> 40, both together</label>
      <p role="status" className="quiet">{say}</p>
    </fieldset>
  );
}

export function SignOut() {
  return <button type="button" className="text-button" onClick={async () => { await ask("sign-out"); location.assign("/"); }}>Sign out on this device</button>;
}

export function Disconnect() {
  const [notes, setNotes] = useState(false);
  const [letters, setLetters] = useState(true);
  const [sure, setSure] = useState(false);
  const [say, setSay] = useState("");
  return (
    <div className="disconnect">
      <label><input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Leave my notes in the books, with the names I signed</label>
      <label><input type="checkbox" checked={letters} onChange={(e) => setLetters(e.target.checked)} /> Leave unopened letters waiting for the people they are for</label>
      <p className="quiet">Anything you leave behind loses its tie to you, so you could not take it back later. Letters to yourself are always destroyed.</p>
      {!sure ? <button type="button" className="button" onClick={() => setSure(true)}>Disconnect and delete</button>
        : <p className="row">This cannot be undone. <button type="button" className="button danger" onClick={async () => { const r = await ask<{ ok: boolean }>("disconnect", { keepNotes: notes, keepLetters: letters }); if (failed(r)) setSay(r.problem); else { try { localStorage.clear(); sessionStorage.clear(); } catch { /* private window */ } location.assign("/?left=1"); } }}>Yes, delete my data</button><button type="button" className="text-button" onClick={() => setSure(false)}>Stay</button></p>}
      {say && <p role="alert" className="problem">{say}</p>}
    </div>
  );
}

export function KeeperButtons({ id, kind }: { id: string; kind: "note" | "report" }) {
  const router = useRouter();
  const go = async (act: string, input: object) => { const r = await ask(act, { id, ...input }); if (failed(r)) alert(r.problem); else router.refresh(); };
  return kind === "note"
    ? <p className="row"><button type="button" className="button small" onClick={() => go("keeper-note", { keep: true })}>Put it in the book</button><button type="button" className="text-button" onClick={() => go("keeper-note", { keep: false })}>Keep it out</button></p>
    : <p className="row"><button type="button" className="button small" onClick={() => go("keeper-report", {})}>Close and destroy this copy</button></p>;
}
