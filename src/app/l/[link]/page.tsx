import type { Metadata } from "next";
import { cache } from "react";
import { letterAtLink } from "@/lib/letters";
import { findPlace, placeName, placeSlug, type Unit } from "@/lib/places";
import { whoIsHere } from "@/lib/session";
import { env } from "@/lib/env";
import { PickUp } from "@/ui/Small";
import { Envelope, Foot, Sky, TopOut } from "@/ui/Scene";

type P = { params: Promise<{ link: string }> };
const find = cache(async (link: string) => { const me = await whoIsHere(); return { me, letter: /^[A-Za-z0-9_-]{32}$/.test(link) ? await letterAtLink(me?.id ?? null, link) : undefined }; });
const spot = (lift: string, kg: number, unit?: Unit) => {
  const at = findPlace(lift, kg)!;
  const [k, l] = [placeName(at.lift, at.place, "kg"), placeName(at.lift, at.place, "lbs")];
  return { lift: at.lift.name.toLowerCase(), at: unit === "kg" || k === l ? k : unit === "lbs" ? l : `${k} (${l})` };
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { letter } = await find((await params).link);
  const robots = { index: false, follow: false };
  if (!letter) return { title: "Letter", robots };
  const title = `${letter.from_name} left something for ${letter.to_name}`;
  const description = "It is sealed, and opens only from the lift it was left at.";
  return { title, description, robots, openGraph: { title, description, siteName: "Cairn for Hevy", images: "/opengraph-image.jpg" } };
}

export default async function LetterLink({ params }: P) {
  const { link } = await params;
  const { me, letter } = await find(link);
  const s = letter && spot(letter.lift, letter.place_kg, me?.unit);
  const there = letter ? `/at/${letter.lift}/${placeSlug(letter.place_kg)}` : "/";
  return (
    <main className="arrive"><Sky /><TopOut><span /></TopOut>
      <div className="arrive-words">
        {letter && !letter.taken && <Envelope name={letter.mine || letter.by_me ? undefined : letter.to_name} glow={!letter.by_me} />}
        {!letter ? <><h1>There is no letter here.</h1><p>The person who left it may have taken it back, or part of the link is missing. Ask them to send it again.</p><a className="button" href="/">See what Cairn is</a></>
          : letter.by_me ? <><h1>This one is yours to send.</h1><p>You left it for {letter.to_name} at {s!.at} on the {s!.lift}. Only they can pick it up.</p><a className="button" href="/letters">See your letters</a></>
          : letter.mine ? <><h1>You have this letter.</h1><p>{letter.from_name} left it for you at {s!.at} on the {s!.lift}.</p><a className="button" href={there}>Go to it</a></>
          : letter.taken ? <><h1>Someone has picked this up.</h1><p>Each letter is for one person. If it was meant for you, tell {letter.from_name}, who can leave another.</p></>
          : <><h1>{letter.to_name}, {letter.from_name} left something for you.</h1>
              <p>It is at {s!.at} on the {s!.lift}. It opens when your Hevy log shows you have lifted that. If you already have, it opens today.</p>
              {me ? <PickUp link={link} to={there} /> : <><a className="button" href={`/connect?to=/l/${link}`}>Connect Hevy to pick it up</a>
                <p className="quiet">Cairn reads your workouts and your profile, and cannot change anything in Hevy. {letter.from_name} will see that the letter was picked up, never what you lift.</p></>}</>}
      </div>
      <Foot contact={env.contact} />
    </main>
  );
}
