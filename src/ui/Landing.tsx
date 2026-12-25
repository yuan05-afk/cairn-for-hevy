import { findLift, placeName, type Place } from "@/lib/places";
import { Hills } from "./Hills";
import { Plate, shapeOf, isLandmark } from "./Plate";
import { StoneExample } from "./Stone";

const squat = findLift("squat")!;
const HERO = squat.places.filter((p) => [20, 30, 40, 50, 60, 70, 80, 90, 100].includes(p.kg));

const Stack = ({ places }: { places: Place[] }) => (
  <div className="hero-stack" aria-hidden="true">
    {places.map((place, i) => ({ place, i, ...shapeOf(i, places.length, isLandmark(squat, place)) })).reverse().map(({ place, i, h, rx, dx }) => (
      <div key={place.kg} className="hero-plate" style={{ "--h": h, "--edge": rx + dx, zIndex: i + 1 } as React.CSSProperties}>
        {place.kg === 60 && <i className="tucked" />}
        <Plate lift={squat} place={place} unit="kg" index={i} count={places.length} top={i === places.length - 1} />
      </div>))}
  </div>
);

const SAYS: Record<string, string> = {
  declined: "You said no in Hevy, so nothing was connected. You can change your mind any time.",
  again: "That sign-in ran out before it finished. Start it once more.",
  down: "Hevy is not answering at the moment. Try again in a few minutes.",
};

export function Landing({ say, left, contact }: { say?: string; left?: boolean; contact: string }) {
  const message = left ? "You are disconnected and your Hevy data is deleted here. To close the door on Hevy's side too, open your profile settings in Hevy, then Apps and AI plugins." : say ? SAYS[say] : undefined;
  return (
    <main className="landing">
      <section className="hero">
        <Hills />
        <p className="wordmark">Cairn</p>
        <div className="hero-words">
          {message && <p className="message" role="status">{message}</p>}
          <h1>Weights are places.</h1>
          <p>Leave something at one. Only someone who lifts it can pick it up.</p>
          <a className="button" href="/connect">Connect Hevy</a>
        </div>
        <Stack places={HERO} />
      </section>

      <div className="leaves">
        <section className="leaf"><h2>Every weight has a book</h2>
          <p>Mountains have a book at the top that you may sign only if you climbed. Now the barbell has one at every plate. Your Hevy log shows you were there, the book opens, and you read what earlier people wrote. Then you sign.</p></section>

        <section className="leaf wide"><div><h2>Leave a letter for one person</h2>
          <p>Write to someone and pick a weight. They get a link that says who left something, and where. Your words stay sealed until the day their log shows the lift.</p></div>
          <StoneExample /></section>

        <section className="leaf"><h2>Or for yourself, later</h2>
          <p>Write to the you who finally benches 100. Once it is sealed, even you cannot read it before then.</p></section>

        <section className="leaf dark"><h2>The empty bar has a book too</h2>
          <p>Anyone who has been past 20 kg can write there for someone on their first day. The low plates sit closest together, because the first kilos are the biggest steps.</p></section>

        <section className="leaf"><h2>What counts as being there</h2>
          <p>One finished rep, in any kind of set. Being at 100 means you have been past 60. A missed rep does not count, and nothing you lift is ever compared with anyone.</p>
          <table><caption>The same plates have two names</caption><thead><tr><th scope="col">On the bar</th><th scope="col">Kilos</th><th scope="col">Pounds</th></tr></thead><tbody>
            {[[20, "Nothing"], [60, "One plate a side"], [100, "Two plates a side"], [140, "Three plates a side"]].map(([kg, name]) => {
              const p = squat.places.find((x) => x.kg === kg)!;
              return <tr key={kg}><th scope="row">{name}</th><td>{placeName(squat, p, "kg")}</td><td>{placeName(squat, p, "lbs")}</td></tr>;
            })}</tbody></table></section>

        <section className="leaf"><h2>What Cairn reads, and who sees it</h2>
          <ul>
            <li>It asks Hevy for two permissions: read your workouts, and read your profile for your name and whether you use kilos or pounds. It cannot change anything in Hevy.</li>
            <li>From each workout it keeps only the highest place it proves.</li>
            <li>Other people see a note only if you sign it, with the name you choose. Nothing is ever posted for you.</li>
            <li>Disconnect and your Hevy data here is deleted on the spot.</li>
          </ul></section>

        <section className="leaf dark"><h2>What it will never do</h2>
          <p>No ranking, no streaks, no countdowns, no reminder to go heavier. The mountain waits.</p></section>

        <section className="leaf last"><h2>You can lie to the book. You will know.</h2>
          <a className="button" href="/connect">Connect Hevy</a></section>
      </div>
      <Foot contact={contact} />
    </main>
  );
}

export const Foot = ({ contact }: { contact: string }) => (
  <footer className="foot">
    <p>Cairn for Hevy is an independent companion. Hevy does not make, run or endorse it.</p>
    <p><a href="/privacy">Privacy</a> <a href="/terms">Terms</a> {contact && <a href={`mailto:${contact}`}>{contact}</a>}</p>
  </footer>
);
