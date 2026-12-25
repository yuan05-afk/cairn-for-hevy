import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { myNotes } from "@/lib/books";
import { env } from "@/lib/env";
import { findPlace, placeName, placeSlug } from "@/lib/places";
import { isKeeper, whoIsHere } from "@/lib/session";
import { Disconnect, Dumbbells, SignOut } from "@/ui/Small";
import { Foot, Sky, Top } from "@/ui/Scene";

export const metadata: Metadata = { title: "You", robots: { index: false } };

export default async function You() {
  const me = await whoIsHere();
  if (!me) redirect("/");
  const notes = await myNotes(me.id);
  return <><Sky quiet /><Top here="you" /><main className="page">
    <div className="page-head"><h1>{me.username ?? "You"}</h1>
    {me.connected ? <p className="lead">Connected to Hevy, read only. Weights are in {me.unit === "kg" ? "kilos" : "pounds"}, as in your Hevy settings.</p> : <p>Not connected to Hevy. <a className="button small" href="/connect?to=/you">Connect Hevy</a></p>}</div>
    <section><h2>Dumbbells</h2><p>Hevy keeps one number for a pair and does not say which it is.</p><Dumbbells now={me.dumbbells} /></section>
    <section><h2>Books you signed</h2>
      {!notes.length && <p>None yet.</p>}
      <ul className="signed">{notes.map((n) => { const at = findPlace(n.lift, n.place_kg)!; return <li key={n.id}>
        <h3><Link href={`/at/${n.lift}/${placeSlug(n.place_kg)}`}>{at.lift.name}, {placeName(at.lift, at.place, me.unit).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}</Link></h3>
        <p className="hand hand-1">{n.body}</p>
        {n.lapsed && <p className="quiet">Out of sight, because your log no longer shows this weight.</p>}
        {n.status === "waiting" && <p className="quiet">A person will read this before others see it.</p>}
        {n.status === "refused" && <p className="quiet">This note was not put in the book.</p>}</li>; })}</ul></section>
    <section><h2>Disconnect and delete</h2>
      <p>This deletes your connection, every place Cairn worked out from your workouts, your settings and your sign-ins, right away.</p><Disconnect /></section>
    <p className="row"><SignOut />{isKeeper(me) && <Link className="text-button" href="/keeper">Keeper of the books</Link>}</p>
  </main><Foot contact={env.contact} /></>;
}
