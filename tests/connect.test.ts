import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { makeWorkout, startHevy, type Account } from "../dev/hevy.ts";
import { accessToken, connect, leave, signOut, tidy, whoHas } from "@/lib/account";
import { HevyError, signInUrl } from "@/lib/hevy";
import { leaveLetter, letterAtLink, openLetter, pickUpLetter } from "@/lib/letters";
import { changePrefs, dueForSync, sync, type SyncState } from "@/lib/sync";
import { raw } from "./helpers";

let hevy: Awaited<ReturnType<typeof startHevy>>;
beforeAll(async () => {
  hevy = await startHevy(4207);
  process.env.HEVY_WEB_URL = process.env.HEVY_API_URL = "http://127.0.0.1:4207";
});
afterAll(() => hevy.stop());
beforeEach(async () => {
  Object.assign(hevy.control, { perWindow: 1000, accessSeconds: 3600, tokenDelayMs: 0, down: false, badSecret: false, onCall: undefined });
  hevy.resetLimit(); hevy.calls.length = 0;
  await raw("update hevy_budget set used = 0, paused_until = null, window_start = now()");
});

const day = (n: number) => new Date(Date.UTC(2024, 0, 1 + n, 7));
const bench = (kg: number, reps = 5) => ({ bench: [{ weight_kg: kg, reps }] });
const signIn = (a: Account) => connect(hevy.codeFor(a));
const highest = async (id: string) => Object.fromEntries((await raw("select lift, max(place_kg)::int as at from marks where person_id = $1 group by lift", [id])).map((r) => [r.lift, r.at]));
const refreshes = () => hevy.calls.filter((c) => c === "token refresh_token").length;
async function finish(id: string): Promise<SyncState> {
  for (let i = 0; i < 50; i++) { const s = await sync(id); if (s.state !== "reading") return s; }
  throw new Error("never finished");
}

describe("signing in", () => {
  it("sends people to Hevy with exactly the documented fields", () => {
    const u = new URL(signInUrl("abc"));
    expect(u.pathname).toBe("/oauth/authorize");
    expect(Object.fromEntries(u.searchParams)).toEqual({ client_id: "cairn-test", redirect_uri: "http://localhost:4200/connect/back", state: "abc" });
  });
  it("creates one person however often they sign in, and signs out one browser at a time", async () => {
    const a = hevy.add("ana", "", "lbs");
    const one = await signIn(a), two = await signIn(a);
    expect(two.personId).toBe(one.personId);
    expect(await whoHas(one.session)).toMatchObject({ username: "ana", unit: "lbs", connected: true });
    await signOut(one.session);
    expect(await whoHas(one.session)).toBeNull();
    expect(await whoHas(two.session)).not.toBeNull();
    for (const s of [undefined, "", "x"]) expect(await whoHas(s)).toBeNull();
  });
  it("a code works once", async () => {
    const code = hevy.codeFor(hevy.add("b", ""));
    await connect(code);
    await expect(connect(code)).rejects.toThrow(HevyError);
  });
  it("keeps tokens and session secrets out of the database in readable form", async () => {
    const { personId, session } = await signIn(hevy.add("c", ""));
    const token = await accessToken(personId);
    const dump = JSON.stringify([await raw("select encode(access_sealed,'escape') a, encode(refresh_sealed,'escape') r from connections"), await raw("select encode(token_hash,'escape') from sessions")]);
    expect(dump).not.toContain(token); expect(dump).not.toContain(session);
  });
});

describe("refreshing", () => {
  it("twenty requests at the same moment refresh once, and nobody is signed out", async () => {
    const a = hevy.add("race", ""); hevy.control.accessSeconds = 30; // already inside the safety margin
    const { personId } = await signIn(a);
    hevy.control.accessSeconds = 3600; hevy.control.tokenDelayMs = 150;
    const tokens = await Promise.all(Array.from({ length: 20 }, () => accessToken(personId)));
    expect(new Set(tokens).size).toBe(1);
    expect(refreshes()).toBe(1);
    expect(await finish(personId)).toMatchObject({ state: "done" });
  });
  it("four pages turned away together refresh once", async () => {
    const a = hevy.add("pages", "", "kg", Array.from({ length: 80 }, (_, i) => makeWorkout(day(i), bench(60))));
    const { personId } = await signIn(a);
    await sync(personId, { forMs: -1 });
    let n = 0; hevy.control.onCall = (p) => { if (p.startsWith("/v1/workouts?page=2&")) { if (!n++) hevy.expireAccess(); } };
    expect(await finish(personId)).toMatchObject({ state: "done" });
    expect(refreshes()).toBe(1);
    expect((await raw("select count(*)::int n from marks where person_id=$1", [personId]))[0].n).toBe(80);
  });
  it("survives many refreshes in a row", async () => {
    const { personId } = await signIn(hevy.add("chain", ""));
    for (let i = 0; i < 6; i++) { hevy.expireAccess(); expect(await sync(personId)).toMatchObject({ state: "done" }); }
    expect(refreshes()).toBe(6);
  });
  it("Hevy being down changes nothing", async () => {
    const a = hevy.add("down", "", "kg", [makeWorkout(day(1), bench(100))]);
    const { personId } = await signIn(a); await finish(personId);
    hevy.expireAccess(); hevy.control.down = true;
    expect(await sync(personId)).toEqual({ state: "unreachable" });
    hevy.control.down = false;
    expect(await sync(personId)).toMatchObject({ state: "done" });
    expect(await highest(personId)).toEqual({ bench: 100 });
  });
  it("a wrong secret on our side deletes nobody", async () => {
    const a = hevy.add("secret", "", "kg", [makeWorkout(day(1), bench(100))]);
    const { personId, session } = await signIn(a); await finish(personId);
    hevy.expireAccess(); hevy.control.badSecret = true;
    expect(await sync(personId)).toEqual({ state: "disconnected" });
    expect(await highest(personId)).toEqual({ bench: 100 });
    expect((await whoHas(session))!.connected).toBe(false);
    hevy.control.badSecret = false;
    await signIn(a);
    expect((await whoHas(session))!.connected).toBe(true);
  });
});

describe("reading a history", () => {
  it("an empty account is a finished account", async () => {
    const { personId } = await signIn(hevy.add("new", ""));
    expect(await finish(personId)).toMatchObject({ state: "done" });
    expect(await highest(personId)).toEqual({});
  });
  it("reads a long one in pieces and never the same page twice", async () => {
    const a = hevy.add("long", "", "kg", Array.from({ length: 1234 }, (_, i) => makeWorkout(day(i), bench(20 + i / 10))));
    const { personId } = await signIn(a);
    hevy.calls.length = 0;
    let steps = 0;
    while ((await sync(personId, { forMs: 40 })).state !== "done") if (++steps > 200) throw new Error("stuck");
    expect(steps).toBeGreaterThan(1);
    const pages = hevy.calls.filter((c) => c.startsWith("/v1/workouts?"));
    expect(pages).toHaveLength(124); expect(new Set(pages).size).toBe(124);
    expect((await raw("select count(*)::int n from marks where person_id=$1", [personId]))[0].n).toBe(1234);
    expect(await highest(personId)).toEqual({ bench: 140 });
  });
  it("two tabs share the work instead of doubling it", async () => {
    const a = hevy.add("tabs", "", "kg", Array.from({ length: 200 }, (_, i) => makeWorkout(day(i), bench(60))));
    const { personId } = await signIn(a); hevy.calls.length = 0;
    await Promise.all(Array.from({ length: 6 }, () => sync(personId)));
    await finish(personId);
    expect(hevy.calls.filter((c) => c.startsWith("/v1/workouts?"))).toHaveLength(20);
  });
  it("stops at our own limit, keeps its place, and goes on in the next window", async () => {
    const a = hevy.add("limit", "", "kg", Array.from({ length: 100 }, (_, i) => makeWorkout(day(i), bench(60))));
    const { personId } = await signIn(a);
    await raw("update hevy_budget set used = 895");
    expect(await sync(personId)).toEqual({ state: "waiting", page: 6, pages: 10 });
    expect(await sync(personId)).toMatchObject({ state: "waiting", page: 6 });
    await raw("update hevy_budget set window_start = now() - interval '6 minutes'");
    expect(await finish(personId)).toMatchObject({ state: "done" });
  });
  it("when Hevy says stop, everyone stops until the window ends", async () => {
    const a = hevy.add("429", "", "kg", Array.from({ length: 100 }, (_, i) => makeWorkout(day(i), bench(60))));
    const { personId } = await signIn(a); const other = await signIn(hevy.add("bystander", ""));
    hevy.resetLimit(); hevy.control.perWindow = 5;
    expect(await sync(personId)).toMatchObject({ state: "waiting" });
    const before = hevy.calls.length;
    expect(await sync(other.personId)).toMatchObject({ state: "waiting" });
    expect(hevy.calls.length).toBe(before);
  });
  it("misses nothing when a workout is deleted while pages are being turned", async () => {
    const all = Array.from({ length: 60 }, (_, i) => makeWorkout(day(i), bench(60)));
    all[59 - 50] = makeWorkout(day(59 - 50), bench(150)); // the best day sits first on page 6
    const a = hevy.add("shift", "", "kg", all);
    const { personId } = await signIn(a);
    let done = false;
    hevy.control.onCall = (p) => { if (!done && p.startsWith("/v1/workouts?page=5&")) { done = true; hevy.remove(a, all[59]!.id); } };
    expect(await finish(personId)).toMatchObject({ state: "done" });
    expect(await highest(personId)).toEqual({ bench: 150 });
    expect((await raw("select count(*)::int n from marks where person_id=$1", [personId]))[0].n).toBe(59);
  });
});

describe("what changes later", () => {
  it("a new, an edited and a deleted workout all count at once", async () => {
    const old = makeWorkout(day(1), bench(80)), typo = makeWorkout(day(2), bench(200));
    const a = hevy.add("later", "", "kg", [old, typo]);
    const { personId } = await signIn(a); await finish(personId);
    expect(await highest(personId)).toEqual({ bench: 200 });
    hevy.save(a, makeWorkout(day(2), bench(20), typo.id));
    hevy.save(a, makeWorkout(day(2), bench(90), typo.id));
    await sync(personId); expect(await highest(personId)).toEqual({ bench: 90 });
    hevy.remove(a, typo.id);
    await sync(personId); expect(await highest(personId)).toEqual({ bench: 80 });
    hevy.save(a, makeWorkout(day(3), { squat: [{ weight_kg: 140, reps: 1 }] }));
    await sync(personId); expect(await highest(personId)).toEqual({ bench: 80, squat: 140 });
  });
  it("asks again only when it is time", async () => {
    const { personId } = await signIn(hevy.add("often", "")); await finish(personId); hevy.calls.length = 0;
    await Promise.all(Array.from({ length: 5 }, () => sync(personId, { ifOlderThanMs: 30_000 })));
    expect(hevy.calls).toHaveLength(0);
  });
  it("changing how dumbbells are logged moves the marks, both ways", async () => {
    const a = hevy.add("db", "", "kg", [makeWorkout(day(1), { dumbbell: [{ weight_kg: 40, reps: 5 }], bench: [{ weight_kg: 100, reps: 1 }] }), makeWorkout(day(2), { dumbbell: [{ weight_kg: 8, reps: 5 }] })]);
    const { personId } = await signIn(a); await finish(personId);
    expect(await highest(personId)).toEqual({ "dumbbell-bench": 40, bench: 100 });
    await changePrefs(personId, { dumbbells: "both" });
    expect(await highest(personId)).toEqual({ "dumbbell-bench": 20, bench: 100 });
    await changePrefs(personId, { dumbbells: "each" });
    expect(await highest(personId)).toEqual({ "dumbbell-bench": 40, bench: 100 });
  });
  it("a letter opens from a real logged set, start to finish", async () => {
    const dad = await signIn(hevy.add("dad", "")); const kid = hevy.add("kid", "", "lbs", [makeWorkout(day(1), bench(130 * 0.45359237))]);
    const { personId } = await signIn(kid); await finish(personId);
    const letter = await leaveLetter(dad.personId, { lift: "bench", kg: 60, toSelf: false, from: "Dad", to: "Kid", text: "One plate." });
    if ("problem" in letter) throw new Error();
    await pickUpLetter(personId, letter.link!);
    expect(await openLetter(personId, letter.id)).toBeUndefined();
    hevy.save(kid, makeWorkout(day(9), { bench: [{ type: "warmup", weight_kg: 61.23, reps: 1 }] })); // 135 lb
    await sync(personId);
    expect(await openLetter(personId, letter.id)).toEqual({ text: "One plate.", from: "Dad" });
  });
});

describe("leaving", () => {
  const counts = async (id: string) => (await raw(`select (select count(*) from people where id=$1)::int people, (select count(*) from connections where person_id=$1)::int connections,
    (select count(*) from marks where person_id=$1)::int marks, (select count(*) from syncs where person_id=$1)::int syncs, (select count(*) from sessions where person_id=$1)::int sessions,
    (select count(*) from notes where author_id=$1)::int notes, (select count(*) from letters where sender_id=$1 or recipient_id=$1)::int letters`, [id]))[0];
  const nothing = { people: 0, connections: 0, marks: 0, syncs: 0, sessions: 0, notes: 0, letters: 0 };

  it("disconnecting in Hevy deletes training data the next time we look", async () => {
    const a = hevy.add("gone", "", "kg", [makeWorkout(day(1), bench(100))]);
    const { personId, session } = await signIn(a); await finish(personId);
    hevy.disconnect(a);
    expect(await sync(personId)).toEqual({ state: "disconnected" });
    expect(await counts(personId)).toMatchObject({ people: 1, connections: 0, marks: 0, syncs: 0 });
    expect(await whoHas(session)).toMatchObject({ connected: false, username: null });
    await signIn(a); await finish(personId);
    expect(await highest(personId)).toEqual({ bench: 100 });
  });
  it("deletes every trace of one person and nothing of another", async () => {
    const a = hevy.add("leaver", "", "kg", [makeWorkout(day(1), bench(100))]), b = hevy.add("stayer", "", "kg", [makeWorkout(day(1), bench(100))]);
    const one = await signIn(a), two = await signIn(b); await finish(one.personId); await finish(two.personId);
    const mine = { lift: "bench", kg: 140, from: "A", to: "B", text: "hi", toSelf: false };
    await leaveLetter(one.personId, { ...mine, toSelf: true });
    const kept = await leaveLetter(one.personId, mine), given = await leaveLetter(two.personId, { ...mine, kg: 60 });
    if ("problem" in kept || "problem" in given) throw new Error();
    await pickUpLetter(one.personId, given.link!); await openLetter(one.personId, given.id);
    const before = await counts(two.personId);
    await leave(one.personId, { notes: false, letters: false });
    expect(await counts(one.personId)).toEqual(nothing);
    expect(await letterAtLink(null, kept.link!)).toBeUndefined();
    expect(await letterAtLink(null, given.link!)).toMatchObject({ taken: false });
    expect(await counts(two.personId)).toEqual(before);
    expect(await whoHas(one.session)).toBeNull(); expect(await whoHas(two.session)).not.toBeNull();
    const text = JSON.stringify(await raw("select row_to_json(p) from people p"));
    expect(text).not.toContain(a.id); expect(text).not.toContain("leaver");
  });
  it("letters can stay for the people they are for", async () => {
    const one = await signIn(hevy.add("l2", "")); const kid = await signIn(hevy.add("k2", "", "kg", [makeWorkout(day(1), bench(60))])); await finish(kid.personId);
    const l = await leaveLetter(one.personId, { lift: "bench", kg: 60, from: "Mum", to: "K", text: "still here", toSelf: false });
    if ("problem" in l) throw new Error();
    await leave(one.personId, { notes: false, letters: true });
    await pickUpLetter(kid.personId, l.link!);
    expect(await openLetter(kid.personId, l.id)).toEqual({ text: "still here", from: "Mum" });
  });
  it("leaving in the middle of reading leaves nothing behind", async () => {
    const a = hevy.add("mid", "", "kg", Array.from({ length: 300 }, (_, i) => makeWorkout(day(i), bench(60))));
    const { personId } = await signIn(a);
    const reading = sync(personId).catch(() => "stopped"); await new Promise((r) => setTimeout(r, 30));
    await leave(personId, { notes: false, letters: false }); await reading;
    expect(await counts(personId)).toEqual(nothing);
  });
  it("the daily round ends what nobody came back to", async () => {
    const { personId } = await signIn(hevy.add("stale", "")); await finish(personId);
    await raw("update connections set refused_since = now() - interval '8 days' where person_id = $1", [personId]);
    await tidy(); expect(await counts(personId)).toMatchObject({ people: 1, connections: 0 });
    await raw("update people set ended_at = now() - interval '31 days' where id = $1", [personId]);
    await tidy(); expect(await counts(personId)).toEqual(nothing);
    expect(await dueForSync(500)).not.toContain(personId);
  });
});
