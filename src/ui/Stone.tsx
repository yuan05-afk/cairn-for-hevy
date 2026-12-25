"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Envelope } from "./Scene";

/** Seen by the writer: the page slides into its envelope and the wax goes on. Then the words leave this device's screen for good. */
export function Sealing({ text, to }: { text: string; to: string }) {
  const [closed, setClosed] = useState(false);
  useEffect(() => { const t = setTimeout(() => setClosed(true), 1500); return () => clearTimeout(t); }, []);
  return (
    <div className="sealing">
      <div className="sealing-page" aria-hidden="true"><p className="hand hand-1">{closed ? "" : text}</p></div>
      <Envelope name={to} />
    </div>
  );
}

/**
 * A stone lying on a letter. It rolls away only after the paper underneath has something
 * to show: until our server answers, there is nothing under here at all.
 */
export function Stone({ label, onLift, children, open, busy }: { label: string; onLift: () => void; children: ReactNode; open: boolean; busy?: boolean }) {
  return (
    <div className="stone-bed" data-open={open || undefined} data-busy={busy || undefined}>
      <Envelope wax={!open} />
      <div className="stone-paper" aria-live="polite">{open && children}</div>
      <button type="button" className="stone" onClick={onLift} disabled={open || busy} aria-hidden={open || undefined} tabIndex={open ? -1 : undefined}>
        <img src="/art/seal-stone.webp" width={720} height={720} alt="" draggable={false} />
        <span className="button">{busy ? "Lifting the stone" : label}</span>
      </button>
    </div>
  );
}
