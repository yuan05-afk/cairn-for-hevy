"use client";
import { useEffect, useRef } from "react";

/** The page of a book. It slides in from the side on a desk and up from below on a phone, where you can also drag it down. */
export function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  const box = useRef<HTMLElement>(null), from = useRef<number | null>(null);
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    box.current!.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, []);
  const drag = (y: number) => { box.current!.style.translate = y > 0 ? `0 ${y}px` : ""; };
  return (
    <aside className="sheet" ref={box} tabIndex={-1} aria-label={label}>
      <div className="grab" onPointerDown={(e) => { if (innerWidth >= 960 || (e.target as HTMLElement).closest("button")) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); box.current!.style.transition = "none"; }}
        onPointerMove={(e) => { if (from.current !== null) drag(e.clientY - from.current); }}
        onPointerUp={(e) => { if (from.current === null) return; const y = e.clientY - from.current; from.current = null; box.current!.style.transition = ""; if (y > 110) onClose(); else drag(0); }}
        onPointerCancel={() => { from.current = null; box.current!.style.transition = ""; drag(0); }}>
        <i aria-hidden="true" />
        <button type="button" className="shut" onClick={onClose} aria-label="Close the book"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
      </div>
      <div className="sheet-in">{children}</div>
    </aside>
  );
}
