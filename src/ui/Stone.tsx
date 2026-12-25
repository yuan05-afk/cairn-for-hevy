"use client";
import { useState, type ReactNode } from "react";

const StoneFace = () => (
  <svg viewBox="0 0 300 300" aria-hidden="true" focusable="false">
      <circle cx="150" cy="153" r="146" fill="#1b1f21" opacity=".28" />
      <circle cx="150" cy="150" r="145" fill="url(#stone)" />
      <circle cx="150" cy="150" r="145" fill="url(#grain)" />
      <circle cx="150" cy="150" r="118" fill="none" stroke="#6d6a61" strokeOpacity=".55" strokeWidth="3" />
      <circle cx="150" cy="152" r="118" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.4" />
      <circle cx="150" cy="150" r="21" fill="#e9e3d2" /><path d="M129 150a21 21 0 0 1 42 0 21 17 0 0 0-42 0Z" fill="#4b4942" />
      <path d="M44 96c18-6 30-2 44-14M210 236c12-10 26-8 36-22M232 78l16 12" stroke="#5d5a52" strokeOpacity=".4" strokeWidth="2" fill="none" />
    </svg>
);

/** Seen by the writer: the stone rolls onto what they wrote, and the words are gone from the page. */
export function StoneClosing({ text }: { text: string }) {
  const [covered, setCovered] = useState(false);
  return (
    <div className="stone-bed closing">
      <div className="stone-paper" aria-hidden="true"><p className="hand hand-1">{covered ? "" : text}</p></div>
      <div className="stone" onAnimationEnd={() => setCovered(true)}><StoneFace /></div>
    </div>
  );
}

/**
 * A stone plate lying on a letter. It slides away only after the paper underneath has something
 * to show: until our server answers, there is nothing under here at all.
 */
export function Stone({ label, onLift, children, open, busy }: { label: string; onLift: () => void; children: ReactNode; open: boolean; busy?: boolean }) {
  return (
    <div className="stone-bed" data-open={open || undefined}>
      <div className="stone-paper" aria-live="polite">{open && children}</div>
      <button type="button" className="stone" onClick={onLift} disabled={open || busy} aria-hidden={open || undefined} tabIndex={open ? -1 : undefined}>
        <StoneFace />
        <span>{busy ? "Lifting the stone" : label}</span>
      </button>
    </div>
  );
}

/** The same moment for visitors. The words under it are ours and say so. */
export function StoneExample() {
  const [open, setOpen] = useState(false);
  return (
    <div className="example">
      <Stone label="Slide the stone away" open={open} onLift={() => setOpen(true)}>
        <p className="hand hand-1">This is where you would find it. Someone wrote to you months ago, picked the weight, and waited.</p>
      </Stone>
      <p className="quiet">{open ? <>An example, written by Cairn. <button type="button" className="text-button" onClick={() => setOpen(false)}>Put the stone back</button></> : "An example. Real ones open only from a logged lift."}</p>
    </div>
  );
}
