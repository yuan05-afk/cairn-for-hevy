"use client";
import { useEffect, useRef } from "react";
import { LIFTS, type LiftId } from "@/lib/places";
import type { Highest } from "@/lib/mountain";
import { shapeOf } from "./Plate";

/** All ten lifts as small cairns, in reach of a thumb. Dark plates are the ones you have been to. */
export function Range({ lift, highest, waiting, onPick }: { lift: LiftId; highest: Highest; waiting: Set<string>; onPick: (l: LiftId) => void }) {
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" }); }, [lift]);
  return (
    <nav className="range" aria-label="Lifts">
      <div className="range-row">
        {LIFTS.map((l) => {
          const n = l.places.length, at = highest[l.id];
          return (
            <button key={l.id} type="button" ref={l.id === lift ? here : undefined} aria-current={l.id === lift ? "true" : undefined} onClick={() => onPick(l.id)}>
              <svg viewBox="0 0 60 58" aria-hidden="true" focusable="false">
                {l.places.map((p, i) => {
                  const w = shapeOf(i, n, false), step = Math.min(3.6, 54 / n);
                  return <rect key={p.kg} x={30 - w.rx * 0.155 + w.dx * 0.1} y={57 - step * (i + 1)} width={w.rx * 0.31} height={step * 0.78} rx=".6" className={at !== undefined && p.kg <= at ? "been" : "not-yet"} />;
                })}
              </svg>
              {waiting.has(l.id) && <i className="seal-dot"><span className="unseen">A letter is waiting</span></i>}
              <span>{l.name}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
