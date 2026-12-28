"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Opening } from "./Opening";

/** Seen by the writer: the page goes down into its envelope, the flap closes and the wax goes on. Then the words leave this device's screen for good. */
export function Sealing({ text, to }: { text: string; to: string }) {
  const [step, setStep] = useState<"open" | "closing" | "gone">("open");
  useEffect(() => { const t = [setTimeout(() => setStep("closing"), 900), setTimeout(() => setStep("gone"), 3200)]; return () => t.forEach(clearTimeout); }, []);
  return <div className="sealing"><Opening open={step === "open"} name={to} seal><p className="hand hand-1" aria-hidden="true">{step === "gone" ? "" : text}</p></Opening></div>;
}

/**
 * A stone lying on a letter. It rolls away only after the paper underneath has something
 * to show: until our server answers, there is nothing under here at all.
 */
export function Stone({ label, onLift, children, open, busy }: { label: string; onLift: () => void; children: ReactNode; open: boolean; busy?: boolean }) {
  return (
    <div className="stone-bed" data-open={open || undefined} data-busy={busy || undefined}>
      <div className="stone-post" aria-live="polite"><Opening open={open}>{open && children}</Opening></div>
      <button type="button" className="stone" onClick={onLift} disabled={open || busy} aria-hidden={open || undefined} tabIndex={open ? -1 : undefined}>
        <img src="/art/seal-stone.webp" width={720} height={720} alt="" draggable={false} />
        <span className="button">{busy ? "Lifting the stone" : label}</span>
      </button>
    </div>
  );
}
