import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { findLift, placeFromSlug } from "@/lib/places";
import { whoIsHere } from "@/lib/session";
import { Top } from "@/ui/Top";
import { Write } from "@/ui/Write";

export const metadata: Metadata = { title: "Leave a letter", robots: { index: false } };

export default async function New({ searchParams }: { searchParams: Promise<{ lift?: string; at?: string }> }) {
  const me = await whoIsHere();
  if (!me) redirect("/");
  const q = await searchParams;
  const at = placeFromSlug(String(q.lift ?? ""), String(q.at ?? ""));
  return <><Top here="letters" /><main className="page"><Write unit={me.unit} lift={at?.lift.id ?? "bench"} kg={at?.place.kg ?? findLift("bench")!.places.find((p) => p.kg === 60)!.kg} /></main></>;
}
