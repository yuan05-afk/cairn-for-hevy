"use client";
import { useEffect, useRef, useState } from "react";

/**
 * An envelope that opens the way one does: the wax lets go, the flap turns over, and the page is drawn up out of the pocket.
 * Everything is one state, so it also closes the same way. `room` keeps space for the page at all times, so nothing around it moves.
 */
export function Opening({ open, children, name, room = false, seal = false }: { open: boolean; children: React.ReactNode; name?: string; room?: boolean; seal?: boolean }) {
  const env = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ page: 0, flap: 0, rise: 0 });
  useEffect(() => {
    const measure = () => {
      const h = env.current!.offsetHeight, full = page.current!.offsetHeight;
      setSize({ page: full, flap: h * 0.6, rise: Math.max(full - h * 1.5, 0) }); // room for the open flap, then for the rest of the page
    };
    const ro = new ResizeObserver(measure); ro.observe(env.current!); ro.observe(page.current!); measure();
    return () => ro.disconnect();
  }, []);
  return (
    <div className="post" data-open={open || undefined} data-room={room || undefined} data-seal={seal || undefined} style={size.page ? { "--page-h": `${size.page}px`, "--flap": `${size.flap}px`, "--rise": `${size.rise}px` } as React.CSSProperties : undefined}>
      <div className="post-rise" />
      <div className="post-env" ref={env}>
        <img className="post-in" src="/art/env-in.webp" width={1000} height={653} alt="" draggable={false} />
        <div className="flap" aria-hidden="true">
          <img className="flap-out" src="/art/env-flap.webp" width={1000} height={380} alt="" draggable={false} />
          <img className="wax" src="/art/wax.webp" width={360} height={360} alt="" draggable={false} />
          <img className="flap-in" src="/art/env-flap-in.webp" width={1000} height={380} alt="" draggable={false} />
        </div>
        <div className="post-page" inert={!open}><div ref={page}>{children}</div></div>
        <img className="post-pocket" src="/art/env-pocket.webp" width={1000} height={653} alt="" draggable={false} />
        {name && <span className="hand hand-1 post-name" aria-hidden="true">{name}</span>}
      </div>
    </div>
  );
}
