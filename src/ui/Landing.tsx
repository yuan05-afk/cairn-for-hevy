import { Bar } from "./Bar";
import { Journey, LoadTheBar, Rise } from "./Play";
import { Plate, seat, shape } from "./Plate";
import { Foot, Sky, TopOut } from "./Scene";

const KEPT = [[shape("block", 1), "Squat 100 kg"], [shape("block", 3, 4), "Bench 60 kg"]] as const;
/** Drawn around a number by hand, once it is seen. */
const Ring = () => <svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d="M70 4C34 1 5 9 4 21c-1 12 30 17 60 16s53-8 52-19C115 7 84 2 50 5" /></svg>;

const SAYS: Record<string, string> = {
  declined: "You said no in Hevy, so nothing was connected. You can change your mind any time.",
  again: "That sign-in ran out before it finished. Start it once more.",
  down: "Hevy is not answering at the moment. Try again in a few minutes.",
  soon: "Signing in with Hevy is not switched on yet. Until it is, you can load the bar below.",
};

export function Landing({ say, left, contact }: { say?: string; left?: boolean; contact: string }) {
  const message = left ? "You are disconnected and your Hevy data is deleted here. To close the door on Hevy's side too, open your profile settings in Hevy, then Apps and AI plugins." : say ? SAYS[say] : undefined;
  return (
    <main className="landing">
      <Journey sky={<Sky />} top={<TopOut how="#how" />} message={message} />
      <LoadTheBar />

      <section className="counts band">
        <Rise><h2>One finished rep gets you there</h2><p className="lead">In any kind of set. Being at 100 means you have been past 60. The same plates count in kilos and in pounds.</p></Rise>
        <ul>{([[20, "20 kg", "45 lb", "The empty bar"], [60, "60 kg", "135 lb", "One plate a side"], [100, "100 kg", "225 lb", "Two plates a side"], [140, "140 kg", "315 lb", "Three plates a side"]] as const).map(([kg, k, l, name], i) => (
          <Rise as="li" key={kg} delay={i * 90} from={i < 2 ? "left" : "right"}><Bar kg={kg} /><b>{k}</b><span>{l}</span><small>{name}</small></Rise>))}</ul>
      </section>

      <section className="reads">
        <picture className="reads-sky" aria-hidden="true"><source media="(max-aspect-ratio: 1/1)" srcSet="/art/peaks-tall.webp" /><img src="/art/peaks.webp" alt="" width={2400} height={1600} loading="lazy" /></picture>
        <Rise><h2>What Cairn reads, and who sees it</h2></Rise>
        <ol>
          <Rise as="li" from="left">
            <div className="log" role="img" aria-label="An example workout. The heaviest squat set, 100 kg, and the heaviest bench press set, 60 kg, are circled.">
              <b>An example workout</b>
              <dl>
                <div><dt>Squat</dt><dd>60 kg × 5</dd><dd>80 kg × 5</dd><dd className="ringed">100 kg × 3<Ring /></dd></div>
                <div><dt>Bench press</dt><dd>40 kg × 8</dd><dd className="ringed">60 kg × 6<Ring /></dd></div>
                <div><dt>Leg curl</dt><dd>35 kg × 12</dd></div>
              </dl>
            </div>
            <h3>It reads your workouts</h3><p>Also your name, and whether you use kilos or pounds. It cannot change anything in Hevy.</p>
          </Rise>
          <Rise as="li" delay={140}>
            <div className="kept" aria-hidden="true">{KEPT.map(([s, name], i) => <div key={name} className="layer" style={{ ...seat(s, i), "--n": i } as React.CSSProperties}><Plate s={s} label={name} /></div>).reverse()}</div>
            <h3>It keeps the highest place</h3><p>The heaviest set of each lift that has books, and its date. Not your notes, photos or other exercises.</p>
          </Rise>
          <Rise as="li" from="right" delay={280}>
            <div className="signing" aria-hidden="true"><img src="/art/open-book.webp" width={1200} height={814} alt="" loading="lazy" draggable={false} /><p className="hand hand-1">Whatever you want the next person to know.</p><p className="hand hand-1">Any name you like</p></div>
            <h3>Others see what you sign</h3><p>A note, only if you sign it, with the name you choose.</p>
          </Rise>
        </ol>
        <Rise className="leaving"><p>Disconnect, and all of your Hevy data here is deleted at that moment.</p><a className="text-button" href="/privacy">Read the privacy page</a></Rise>
      </section>

      <section className="end">
        <picture aria-hidden="true"><img src="/art/dawn.webp" alt="" width={2000} height={1250} loading="lazy" /></picture>
        <Rise className="end-words"><h2>You can lie to the book. You will know.</h2><a className="button light" href="/connect">Connect Hevy</a></Rise>
        <img className="end-stones" src="/art/stones.webp" width={700} height={560} alt="" loading="lazy" draggable={false} />
      </section>
      <Foot contact={contact} />
    </main>
  );
}
