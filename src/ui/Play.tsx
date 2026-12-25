"use client";
/** The parts of the front page you can touch. */
import { useEffect, useRef, useState } from "react";
import { Bar } from "./Bar";
import { Plate, seat, shape } from "./Plate";
import { Envelope } from "./Scene";

/** Settles into place the first time it is scrolled to. */
export function Rise({ children, delay = 0, className = "", as: Tag = "div" }: { children: React.ReactNode; delay?: number; className?: string; as?: "div" | "li" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { ref.current!.dataset.seen = ""; io.disconnect(); } }, { rootMargin: "0px 0px -10% 0px" });
    io.observe(ref.current!); return () => io.disconnect();
  }, []);
  return <Tag ref={ref as never} className={`rise ${className}`} style={{ "--delay": `${delay}ms` } as React.CSSProperties}>{children}</Tag>;
}

const STOPS = [20, 40, 60, 80, 100];
const SAY: Record<number, string> = { 20: "The empty bar. A letter is waiting at 100.", 40: "Ten a side. Still sealed.", 60: "One plate a side. Still sealed.", 80: "Nearly. It does not mind waiting.", 100: "Two plates a side. It is yours." };

export function LoadTheBar() {
  const [at, setAt] = useState(0);
  const kg = STOPS[at]!, there = kg === 100;
  return (
    <section className="try band" id="try" data-there={there || undefined}>
      <Rise><h2>Go on, load the bar</h2></Rise>
      <Rise className="try-bar"><Bar kg={kg} /></Rise>
      <div className="stepper">
        <button type="button" aria-label="Take plates off" disabled={at === 0} onClick={() => setAt(at - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg></button>
        <output aria-live="polite"><b key={kg}>{kg}</b> kg</output>
        <button type="button" aria-label="Add plates" disabled={there} onClick={() => setAt(at + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" /></svg></button>
      </div>
      <p className="lead" role="status">{SAY[kg]}</p>
      <div className="try-letter">
        <Envelope wax={!there} />
        <div className="unfold" inert={!there}><p className="hand hand-1">If you are reading this, you did it. I knew before you did.</p><p className="hand hand-1">Mika</p></div>
      </div>
      <p className="quiet">An example. Real letters open only from a lift in your Hevy log.</p>
    </section>
  );
}

const STEPS = [
  ["Every weight has a book", "Mountains keep one at the top. Your Hevy log shows you were there, so it opens. Read what people wrote, then sign."],
  ["Leave a letter for one person", "They get a link that says who left it, and where. Your words stay sealed until their log shows the lift. You can write to yourself, too."],
  ["The rest waits in the mist", "No ranking, no streaks, no reminder to go heavier. It clears when you get there."],
] as const;
const PILE = [shape("block", 0), shape("iron", 1, 6), shape("rubber", 2, -5), shape("block", 3, 3), shape("rubber", 4, -5), shape("iron", 5, 4), shape("block", 6, 0)];
const NAMES = ["20 kg", "30 kg", "40 kg", "60 kg", "80 kg", "90 kg", "100 kg"];

/** One cairn, held still while the page scrolls past it. */
export function Story() {
  const [step, setStep] = useState(0);
  const marks = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setStep(marks.current.indexOf(e.target as HTMLElement)); }, { rootMargin: "-50% 0px -50% 0px" });
    marks.current.forEach((m) => m && io.observe(m)); return () => io.disconnect();
  }, []);
  return (
    <section className="story" id="how" data-step={step}>
      <div className="stage" aria-hidden="true">
        <div className="pile">
          {PILE.map((s, i) => (
            <div key={i} className="layer" data-up={(step === 0 && i >= 3) || undefined} style={{ ...seat(s, i), "--n": i } as React.CSSProperties}>
              {i === 3 && <img className="under-book" src="/art/book.webp" width={900} height={274} alt="" draggable={false} loading="lazy" />}
              {i === 4 && <img className="tucked" src="/art/letter-side.webp" width={840} height={153} alt="" draggable={false} loading="lazy" />}
              <Plate s={s} label={NAMES[i]} mist={step === 2 && i >= 4} />
            </div>)).reverse()}
        </div>
      </div>
      {STEPS.map(([title, text], i) => <div key={title} className="chapter" ref={(el) => { marks.current[i] = el; }} data-on={step === i || undefined}><div><h2>{title}</h2><p className="lead">{text}</p></div></div>)}
    </section>
  );
}
