import { findLift } from "@/lib/places";
import { Bar } from "./Bar";
import { LoadTheBar, Rise, Story } from "./Play";
import { labelOf, Plate, seat, shape } from "./Plate";
import { Foot, Sky, TopOut } from "./Scene";

const SAYS: Record<string, string> = {
  declined: "You said no in Hevy, so nothing was connected. You can change your mind any time.",
  again: "That sign-in ran out before it finished. Start it once more.",
  down: "Hevy is not answering at the moment. Try again in a few minutes.",
  soon: "Signing in with Hevy is not switched on yet. Until it is, you can load the bar below.",
};
const squat = findLift("squat")!;
const PILE = [[50, shape("rubber", 0)], [60, shape("block", 1, -5)], [70, shape("iron", 2, 6)], [80, shape("rubber", 3, -4)], [90, shape("iron", 4, 5)], [100, shape("block", 5, -2)]] as const;

export function Landing({ say, left, contact }: { say?: string; left?: boolean; contact: string }) {
  const message = left ? "You are disconnected and your Hevy data is deleted here. To close the door on Hevy's side too, open your profile settings in Hevy, then Apps and AI plugins." : say ? SAYS[say] : undefined;
  return (
    <main className="landing">
      <section className="hero">
        <Sky />
        <TopOut how="#how" />
        <div className="hero-words">
          {message && <p role="status" className="message">{message}</p>}
          <h1>Weights are places.</h1>
          <p>Leave something at one. Only someone who lifts it can pick it up.</p>
          <div className="row"><a className="button" href="/connect">Connect Hevy</a><a className="button glass" href="#try">Load the bar</a></div>
        </div>
        <div className="pile" aria-hidden="true">
          <img className="top-stones" src="/art/stones.webp" width={700} height={560} alt="" draggable={false} />
          {PILE.map(([kg, s], i) => (
            <div key={kg} className="layer" style={{ ...seat(s, i), "--n": i } as React.CSSProperties}>
              {i === 3 && <img className="tucked" src="/art/letter-side.webp" width={840} height={153} alt="" draggable={false} />}
              <Plate s={s} eager label={labelOf(squat, squat.places.find((p) => p.kg === kg)!, "kg")} />
            </div>)).reverse()}
        </div>
        <i className="hero-mist" aria-hidden="true" />
      </section>

      <LoadTheBar />
      <Story />

      <section className="counts band">
        <Rise><h2>One finished rep gets you there</h2><p className="lead">In any kind of set. Being at 100 means you have been past 60. The same plates count in kilos and in pounds.</p></Rise>
        <ul>{([[20, "20 kg", "45 lb", "The empty bar"], [60, "60 kg", "135 lb", "One plate a side"], [100, "100 kg", "225 lb", "Two plates a side"], [140, "140 kg", "315 lb", "Three plates a side"]] as const).map(([kg, k, l, name], i) => (
          <Rise as="li" key={kg} delay={i * 90}><Bar kg={kg} still /><b>{k}</b><span>{l}</span><small>{name}</small></Rise>))}</ul>
      </section>

      <section className="reads band">
        <Rise><h2>What Cairn reads, and who sees it</h2></Rise>
        <dl>{([["Reads", "Your workouts, your name, and kilos or pounds. It cannot change anything in Hevy."], ["Keeps", "The highest place each workout proves. Nothing else from it."], ["Shows", "A note, only if you sign it, with the name you choose."], ["Deletes", "All of your Hevy data, the moment you disconnect."]] as const).map(([k, v], i) => (
          <Rise key={k} delay={i * 80}><dt>{k}</dt><dd>{v}</dd></Rise>))}</dl>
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
