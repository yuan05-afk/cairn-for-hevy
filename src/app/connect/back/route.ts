import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { connect } from "@/lib/account";
import { env } from "@/lib/env";
import { HevyError } from "@/lib/hevy";
import { cookieRules, safePath, SESSION, STATE } from "@/lib/session";

export const dynamic = "force-dynamic";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const [state = "", ...rest] = (request.cookies.get(STATE)?.value ?? "").split(".");
  const to = safePath(rest.join("."));
  const go = (path: string) => {
    const r = NextResponse.redirect(new URL(path, env.siteUrl));
    r.cookies.set(STATE, "", cookieRules(0));
    r.headers.set("cache-control", "no-store");
    return r;
  };
  const again = (why: string) => go(`/?connect=${why}`);

  if (!state || !same(state, q.get("state") ?? "")) return again("again");
  if (q.get("error")) return again("declined");
  const code = q.get("code");
  if (!code) return again("again");
  try {
    const { session } = await connect(code);
    const r = go(to);
    r.cookies.set(SESSION, session, cookieRules(60 * 86400));
    return r;
  } catch (e) {
    if (!(e instanceof HevyError)) console.error("connect failed", e instanceof Error ? e.message : e);
    return again(e instanceof HevyError && (e.trouble === "down" || e.trouble === "busy") ? "down" : "again");
  }
}
