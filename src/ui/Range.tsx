"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { LIFTS, type LiftId } from "@/lib/places";

/** All ten lifts, in reach of a thumb. */
export function Range({ lift, waiting, onPick }: { lift: LiftId; waiting: Set<string>; onPick: (l: LiftId) => void }) {
  const here = useRef<HTMLButtonElement>(null), row = useRef<HTMLDivElement>(null);
  const fit = () => { const b = here.current, r = row.current; if (b && r) { r.style.setProperty("--x", `${b.offsetLeft}px`); r.style.setProperty("--w", `${b.offsetWidth}px`); } };
  useLayoutEffect(fit, [lift]);
  useEffect(() => {
    const b = here.current!, r = row.current!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm ? "instant" : "smooth" });
    const ro = new ResizeObserver(fit); ro.observe(b); return () => ro.disconnect();
  }, [lift]);
  return (
    <nav className="range" aria-label="Lifts">
      <div className="range-row" ref={row}>
        <i className="range-thumb" aria-hidden="true" />
        {LIFTS.map((l) => (
          <button key={l.id} type="button" ref={l.id === lift ? here : undefined} aria-current={l.id === lift ? "true" : undefined} onClick={() => onPick(l.id)}>
            {l.name}{waiting.has(l.id) && <i className="seal-dot"><span className="unseen">A letter is waiting</span></i>}
          </button>))}
      </div>
    </nav>
  );
}
