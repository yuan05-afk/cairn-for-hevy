import { env } from "@/lib/env";
import { mountainOf } from "@/lib/mountain";
import { whoIsHere } from "@/lib/session";
import { Landing } from "@/ui/Landing";
import { Mountain } from "@/ui/Mountain";
import { Top } from "@/ui/Scene";

export default async function Home({ searchParams }: { searchParams: Promise<{ connect?: string; left?: string }> }) {
  const me = await whoIsHere();
  const q = await searchParams;
  if (!me) return <Landing say={typeof q.connect === "string" ? q.connect : undefined} left={Boolean(q.left)} contact={env.contact} />;
  return <><Top /><Mountain initial={await mountainOf(me.id)} unit={me.unit} connected={me.connected} /></>;
}
