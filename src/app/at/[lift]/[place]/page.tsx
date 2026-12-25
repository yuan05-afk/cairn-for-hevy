import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { mountainOf } from "@/lib/mountain";
import { placeFromSlug } from "@/lib/places";
import { whoIsHere } from "@/lib/session";
import { Mountain } from "@/ui/Mountain";
import { Top } from "@/ui/Scene";

type P = { params: Promise<{ lift: string; place: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params; return { title: placeFromSlug(p.lift, p.place)?.lift.name, robots: { index: false } };
}

export default async function At({ params }: P) {
  const p = await params;
  const at = placeFromSlug(p.lift, p.place);
  if (!at) notFound();
  const me = await whoIsHere();
  if (!me) redirect("/");
  return <><Top /><Mountain initial={await mountainOf(me.id)} unit={me.unit} connected={me.connected} start={{ lift: at.lift.id, kg: at.place.kg }} /></>;
}
