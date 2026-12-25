import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { asWorker } from "@/lib/db";
import { env } from "@/lib/env";
import { sync } from "@/lib/sync";

export const maxDuration = 30;

/** Hevy calls this when a connected person saves a workout. It wants exactly 200, within 5 seconds. */
export async function POST(request: Request) {
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > 10_000) return new Response("too large", { status: 413 });
  if (!env.canConnect) return new Response("bad signature", { status: 401 }); // no Hevy app yet, so nobody can have signed this
  const expected = "sha256=" + createHmac("sha256", env.hevyClientSecret).update(raw).digest("hex");
  const received = request.headers.get("hevy-signature") ?? "";
  if (received.length !== expected.length || !timingSafeEqual(Buffer.from(received), Buffer.from(expected))) {
    return new Response("bad signature", { status: 401 });
  }
  let userId: unknown;
  try { userId = JSON.parse(raw.toString()).userId; } catch { /* answered below: nothing to do */ }
  if (typeof userId === "string") {
    const { rows } = await asWorker((db) => db.query("select id from people where hevy_id = $1", [userId]));
    if (rows[0]) after(() => sync(rows[0].id, { forMs: 15_000 }).catch((e) => console.error("webhook sync failed", e instanceof Error ? e.message : e)));
  }
  return new Response("ok", { status: 200 });
}
