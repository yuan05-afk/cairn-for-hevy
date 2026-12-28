import Link from "next/link";

/** Morning above the clouds. One photo, used everywhere, so every page is the same mountain. */
export const Sky = ({ quiet = false }: { quiet?: boolean }) => (
  <div className={quiet ? "sky quiet-sky" : "sky"} aria-hidden="true">
    <picture><source media="(max-aspect-ratio: 1/1)" srcSet="/art/peaks-tall.webp" /><img src="/art/peaks.webp" alt="" width={2400} height={1600} fetchPriority={quiet ? "low" : "high"} /></picture>
    <i className="cloud" /><i className="cloud low" />
  </div>
);

export const Mark = () => (
  <svg className="mark" viewBox="0 0 28 28" aria-hidden="true" focusable="false"><rect x="2" y="20" width="24" height="6" rx="3" /><rect x="5.5" y="12" width="17" height="6" rx="3" /><rect x="9.5" y="4" width="9" height="6" rx="3" className="mark-top" /></svg>
);

export const Top = ({ here }: { here?: "letters" | "you" }) => (
  <nav className="top" aria-label="Cairn">
    <Link href="/letters" aria-current={here === "letters" ? "page" : undefined}>Letters</Link>
    <Link href="/" className="wordmark"><Mark />Cairn</Link>
    <Link href="/you" aria-current={here === "you" ? "page" : undefined}>You</Link>
  </nav>
);
export const TopOut = ({ children, how = "/?show=how" }: { children?: React.ReactNode; how?: string }) => (
  <nav className="top" aria-label="Cairn"><a href={how}>How it works</a><a href="/" className="wordmark"><Mark />Cairn</a>{children ?? <a href="/connect">Connect<span> Hevy</span></a>}</nav>
);

export const Foot = ({ contact }: { contact: string }) => (
  <footer className="foot">
    <p>Cairn for Hevy is an independent companion. Hevy does not make, run or endorse it.</p>
    <p><a href="/privacy">Privacy</a><a href="/terms">Terms</a>{contact && <a href={`mailto:${contact}`}>Contact</a>}</p>
    <p>Photos: Tomo Nogi and David East, public domain.</p>
  </footer>
);

/** A letter as it lies on the mountain. `wax` is the promise that nobody has read it. */
export const Envelope = ({ name, wax = true, glow = false }: { name?: string; wax?: boolean; glow?: boolean }) => (
  <span className="envelope" data-glow={glow || undefined}>
    <img src="/art/envelope.webp" width={1000} height={653} alt="" draggable={false} />
    {wax && <img className="wax" src="/art/wax.webp" width={320} height={320} alt="" draggable={false} />}
    {name && <span className="hand hand-1" aria-hidden="true">{name}</span>}
  </span>
);
