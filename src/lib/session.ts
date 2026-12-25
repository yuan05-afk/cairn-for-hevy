import { cookies } from "next/headers";
import { cache } from "react";
import { whoHas, type Me } from "./account";
import { env } from "./env";

export const SESSION = "cairn_session";
export const STATE = "cairn_state";
const secure = () => env.siteUrl.startsWith("https:");
export const cookieRules = (seconds: number) => ({ httpOnly: true, secure: secure(), sameSite: "lax" as const, path: "/", maxAge: seconds });

export const sessionToken = async () => (await cookies()).get(SESSION)?.value;
export const whoIsHere = cache(async (): Promise<Me | null> => whoHas(await sessionToken()));
export const isKeeper = (me: Me | null): me is Me => Boolean(me && env.keepers.includes(me.hevy_id));

/** Only paths on this site. */
export const safePath = (p: string | null | undefined): string =>
  p && /^\/(?![\/\\])[\w\-/?=&.%]*$/.test(p) ? p : "/";
