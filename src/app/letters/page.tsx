import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { lettersForMe, lettersFromMe } from "@/lib/letters";
import { findPlace, placeName, placeSlug } from "@/lib/places";
import { whoIsHere } from "@/lib/session";
import { SentActions } from "@/ui/Small";
import { Envelope, Sky, Top } from "@/ui/Scene";

export const metadata: Metadata = { title: "Letters", robots: { index: false } };

export default async function Letters() {
  const me = await whoIsHere();
  if (!me) redirect("/");
  const [inbox, sent] = await Promise.all([lettersForMe(me.id), lettersFromMe(me.id)]);
  const where = (lift: string, kg: number) => { const at = findPlace(lift, kg)!; return `${at.lift.name}, ${placeName(at.lift, at.place, me.unit).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`; };
  const date = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });
  return <><Sky quiet /><Top here="letters" /><main className="page">
    <div className="page-head"><h1>Letters</h1><p className="lead">Left at a weight, for one person.</p><Link className="button" href="/letters/new">Leave a letter</Link></div>
    <section><h2>For you</h2>
      {!inbox.length && <p>Nobody has left you anything yet. When someone does, they will send you a link.</p>}
      <ul className="letters">{inbox.map((l) => <li key={l.id}><Envelope wax={!l.opened_at} glow={l.ready && !l.opened_at} name={l.to_self ? "Me" : undefined} />
        <h3><Link href={`/at/${l.lift}/${placeSlug(l.place_kg)}`}>{where(l.lift, l.place_kg)}</Link></h3>
        <p>{l.to_self ? "From you" : `From ${l.from_name}`}. {l.opened_at ? `Opened ${date(l.opened_at)}.` : l.ready ? "Ready to open." : "Sealed until you lift it."}</p></li>)}</ul></section>
    <section><h2>Left by you</h2>
      {!sent.length && <p>You have not left a letter yet.</p>}
      <ul className="letters">{sent.map((l) => <li key={l.id}><Envelope wax={!l.told_at} name={l.to_self ? "Me" : l.to_name} />
        <h3>{where(l.lift, l.place_kg)}</h3>
        <p>{l.to_self ? "For you" : `For ${l.to_name}`}, {date(l.created_at)}. {l.told_at ? `${l.to_name} opened it and wanted you to know.` : l.picked_up ? `${l.to_name} has the letter with them. If they open it, telling you is up to them.` : l.to_self ? "Waiting for you." : "Waiting on the mountain."}</p>
        <SentActions id={l.id} to={l.to_name} toSelf={l.to_self} told={Boolean(l.told_at)} /></li>)}</ul></section>
  </main></>;
}
