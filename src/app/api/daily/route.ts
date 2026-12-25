import { timingSafeEqual } from "node:crypto";
import { tidy } from "@/lib/account";
import { env } from "@/lib/env";
import { dueForSync, sync } from "@/lib/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Once a day: finish endings, and look in on everyone so a disconnection in Hevy is noticed. */
export async function GET(request: Request) {
  const given = Buffer.from(request.headers.get("authorization") ?? ""), wanted = Buffer.from(`Bearer ${env.cronSecret}`);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response("no", { status: 401 });
  await tidy();
  const end = Date.now() + 45_000;
  let looked = 0;
  for (const id of await dueForSync(500)) {
    if (Date.now() > end) break;
    try {
      if ((await sync(id, { forMs: 5000 })).state === "waiting") break;
      looked++;
    } catch (e) { console.error("daily sync failed", e instanceof Error ? e.message : e); }
  }
  return Response.json({ looked });
}
