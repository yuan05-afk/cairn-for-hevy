import { Bar } from "./Bar";
import { Journey, LoadTheBar, Rise } from "./Play";
import { Foot, Sky, TopOut } from "./Scene";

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
          <Rise as="li" key={kg} delay={i * 90} from={i < 2 ? "left" : "right"}><Bar kg={kg} still /><b>{k}</b><span>{l}</span><small>{name}</small></Rise>))}</ul>
      </section>

      <section className="reads">
        <Rise from="left"><h2>What Cairn reads, and who sees it</h2></Rise>
        <dl>{([["Reads", "Your workouts, your name, and kilos or pounds. It cannot change anything in Hevy."], ["Keeps", "The highest place each workout proves. Nothing else from it."], ["Shows", "A note, only if you sign it, with the name you choose."], ["Deletes", "All of your Hevy data, the moment you disconnect."]] as const).map(([k, v], i) => (
          <Rise key={k} delay={i * 80} from="right"><dt>{k}</dt><dd>{v}</dd></Rise>))}</dl>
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
