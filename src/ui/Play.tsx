"use client";
/** The parts of the front page you can touch. */
import { useEffect, useRef, useState } from "react";
import { Bar } from "./Bar";
import { Opening } from "./Opening";
import { Plate, seat, shape } from "./Plate";
import { Envelope } from "./Scene";

/** Settles into place the first time it is scrolled to. */
export function Rise({ children, delay = 0, className = "", from, as: Tag = "div" }: { children: React.ReactNode; delay?: number; className?: string; from?: "left" | "right"; as?: "div" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { ref.current!.dataset.seen = ""; io.disconnect(); } }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(ref.current!); return () => io.disconnect();
  }, []);
  return <Tag ref={ref as never} className={`rise ${className}`} data-from={from} style={{ "--delay": `${delay}ms` } as React.CSSProperties}>{children}</Tag>;
}

const STOPS = [20, 40, 60, 80, 100];
const SAY: Record<number, string> = { 20: "The empty bar. A letter is waiting at 100.", 40: "Ten a side. Still sealed.", 60: "One plate a side. Still sealed.", 80: "Nearly. It does not mind waiting.", 100: "Two plates a side. It is yours." };

export function LoadTheBar() {
  const [[at, was], setAt] = useState([0, 0]);
  const kg = STOPS[at]!, there = kg === 100, move = (by: number) => setAt(([n]) => [Math.min(STOPS.length - 1, Math.max(0, n + by)), n]);
  return (
    <section className="try" id="try" data-there={there || undefined}>
      <Rise className="try-title"><h2>Go on, load the bar</h2></Rise>
      <Rise className="try-lift" from="left">
        <Bar kg={kg} was={STOPS[was]!} stops={STOPS} />
        <div className="stepper">
          <button type="button" aria-label="Take plates off" disabled={at === 0} onClick={() => move(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg></button>
          <output aria-live="polite"><b key={kg} data-down={at < was || undefined}>{kg}</b> kg</output>
          <button type="button" aria-label="Add plates" disabled={there} onClick={() => move(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg></button>
        </div>
        <p className="lead" role="status">{SAY[kg]}</p>
      </Rise>
      <Rise className="try-side" from="right">
        <Opening open={there} room><p className="hand hand-1">If you are reading this, you did it. I knew before you did.</p><p className="hand hand-1 signed">Mika</p></Opening>
        <p className="quiet">An example. Real letters open only from a lift in your Hevy log.</p>
      </Rise>
    </section>
  );
}

const CHAPTERS = [
  ["Every weight has a book", "Mountains keep one at the top. Your Hevy log shows you were there, so it opens. Read what people wrote, then sign."],
  ["Leave a letter for one person", "They get a link that says who left it, and where. Your words stay sealed until their log shows the lift. You can write to yourself, too."],
  ["The rest waits in the mist", "No ranking, no streaks, no reminder to go heavier. It clears when you get there."],
] as const;
const PILE = [[shape("block", 0), "20 kg"], [shape("iron", 1, 6), "40 kg"], [shape("block", 2, -5), "60 kg"], [shape("iron", 3, 5), "70 kg"], [shape("rubber", 4, -4), "80 kg"], [shape("iron", 5, 4), "90 kg"], [shape("block", 6, -1), "100 kg"]] as const;
/** The plate the book lies under, and the first one the mist takes. */
const BOOK = 2, MIST = 4;

const part = (p: number, from: number, to: number) => { const x = Math.min(1, Math.max(0, (p - from) / (to - from))); return x * x * (3 - 2 * x); };
/** Where everything is after scrolling `p` screens. Side by side, one text may arrive while the other leaves. In one column (`apart`) it waits its turn. */
const at = (p: number, apart: boolean): Record<string, number> => {
  const wait = apart ? 0.12 : -0.08;
  return {
    "--gone": part(p, 0.02, 0.5), "--rise": part(p, 0.12, 0.95),
    "--in0": part(p, 0.5, 0.85), "--out0": part(p, 1.4, 1.65), "--in1": part(p, 1.53 + wait, 1.85 + wait), "--out1": part(p, 2.4, 2.65), "--in2": part(p, 2.53 + wait, 2.85 + wait),
    "--book": part(p, 0.6, 1) - part(p, 1.35, 1.65), "--letter": part(p, 1.5, 2) - part(p, 2.35, 2.7), "--mist": part(p, 2.45, 3),
  };
};

/** One cairn from the first word to the last. Scrolling moves the camera, and the words come and go beside it. */
export function Journey({ sky, top, message }: { sky: React.ReactNode; top: React.ReactNode; message?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!, calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 40rem) and (min-aspect-ratio: 1/1)");
    let now = -1, frame = 0;
    const draw = () => {
      const want = Math.max(0, -el.getBoundingClientRect().top / innerHeight);
      // Follow the finger with a little weight, like something heavy being moved.
      now = now < 0 || calm.matches || Math.abs(want - now) < 0.0008 ? want : now + (want - now) * 0.16;
      for (const [k, v] of Object.entries(at(now, !wide.matches))) el.style.setProperty(k, v.toFixed(4));
      el.toggleAttribute("data-gone", now > 0.5);
      frame = now === want ? 0 : requestAnimationFrame(draw);
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
    draw(); addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", wake); removeEventListener("resize", wake); };
  }, []);
  return (
    <section className="journey" ref={ref}>
      <div className="stage">
        {sky}
        <i className="veil" aria-hidden="true" />
        {top}
        <div className="hero-words">
          {message && <p role="status" className="message">{message}</p>}
          <h1><span>Weights</span> <span>are places.</span></h1>
          <p>Leave something at one. Only someone who lifts it can pick it up.</p>
          <div className="row"><a className="button" href="/connect">Connect Hevy</a><a className="button glass" href="#try">Load the bar</a></div>
        </div>
        <div className="sent" aria-hidden="true"><Envelope /></div>
        <div className="pile" aria-hidden="true">
          <img className="top-stones" src="/art/stones.webp" width={700} height={560} alt="" draggable={false} />
          {PILE.map(([s, name], i) => (
            <div key={name} className="layer" data-up={i >= BOOK || undefined} style={{ ...seat(s, i), "--n": i, "--k": PILE.length - 1 - i } as React.CSSProperties}>
              {i === BOOK && <img className="under-book" src="/art/book.webp" width={900} height={274} alt="" draggable={false} />}
              {i === MIST && <img className="tucked" src="/art/letter-side.webp" width={840} height={153} alt="" draggable={false} />}
              <Plate s={s} label={name} mist={i >= MIST ? false : undefined} eager />
            </div>)).reverse()}
        </div>
        <i className="hero-mist" aria-hidden="true" />
        {CHAPTERS.map(([title, text], i) => <div key={title} className="chapter" data-side={i % 2 ? "right" : "left"} style={{ "--in": `var(--in${i})`, "--out": `var(--out${i}, 0)` } as React.CSSProperties}><h2>{title}</h2><p className="lead">{text}</p></div>)}
      </div>
      <i id="how" />
    </section>
  );
}
