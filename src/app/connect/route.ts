import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { signInUrl } from "@/lib/hevy";
import { newToken } from "@/lib/seal";
import { cookieRules, safePath, STATE } from "@/lib/session";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  if (!env.canConnect) return NextResponse.redirect(`${env.siteUrl}/?connect=soon`);
  const state = newToken();
  const response = NextResponse.redirect(signInUrl(state));
  response.cookies.set(STATE, `${state}.${safePath(request.nextUrl.searchParams.get("to"))}`, cookieRules(900));
  response.headers.set("cache-control", "no-store");
  return response;
}
