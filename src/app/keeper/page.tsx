import { notFound } from "next/navigation";
import { forKeeper } from "@/lib/books";
import { isKeeper, whoIsHere } from "@/lib/session";
import { KeeperButtons } from "@/ui/Small";
import { Sky, Top } from "@/ui/Scene";

export const metadata = { title: "Keeper", robots: { index: false } };

export default async function Keeper() {
  if (!isKeeper(await whoIsHere())) notFound();
  const { notes, letters } = await forKeeper();
  return <><Sky quiet /><Top /><main className="page"><h1>Keeper of the books</h1>
    <section><h2>Notes to read</h2>{!notes.length && <p>Nothing is waiting.</p>}
      <ul className="signed">{notes.map((n) => <li key={n.id}><h3>{n.lift}, {n.place_kg} kg</h3><p className="note-raw">{n.body}</p><p>Signed {n.signed_as}. {n.reasons.length ? `Reported: ${n.reasons.join(", ")}.` : "Held by the screen."}</p><KeeperButtons id={n.id} kind="note" /></li>)}</ul></section>
    <section><h2>Reported letters</h2>{!letters.length && <p>None.</p>}
      <ul className="signed">{letters.map((l) => <li key={l.id}><h3>{l.reason}</h3><p className="note-raw">{l.text ?? "Reported before it was opened, so its text stays sealed."}</p><KeeperButtons id={l.id} kind="report" /></li>)}</ul></section>
  </main></>;
}
