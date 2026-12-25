import { describe, expect, it } from "vitest";
import { blockAuthor, closeReport, decideNote, forKeeper, myNotes, readBook, reportNote, signBook, takeDown, type Note } from "@/lib/books";
import { asPerson, asWorker } from "@/lib/db";
import { leave } from "@/lib/account";
import { leaveLetter, openLetter, pickUpLetter, reportLetter } from "@/lib/letters";
import { screen } from "@/lib/screen";
import { log, person, raw, unlog } from "./helpers";

const at = async (lift: string, kg: number) => { const p = await person(); await log(p, lift, kg); return p; };
const sign = async (p: string, lift: string, kg: number, text = "Made it.", name = "A") => {
  const n = await signBook(p, lift, kg, name, text); if ("problem" in n) throw new Error(n.problem); return n as Note;
};
const bodies = async (p: string, lift: string, kg: number) => { const b = await readBook(p, lift, kg); return b.open ? b.notes.map((n) => n.body) : "closed"; };

describe("a book", () => {
  it("is empty and honest at first, then holds what people wrote", async () => {
    const a = await at("row", 100), b = await at("row", 80);
    expect(await readBook(a, "row", 80)).toEqual({ open: true, notes: [], mine: null });
    await sign(a, "row", 80, "First.");
    expect(await bodies(b, "row", 80)).toEqual(["First."]);
    expect(await bodies(b, "row", 90)).toBe("closed");
  });
  it("a closed book says nothing about what is inside", async () => {
    const a = await at("row", 150), b = await at("row", 100); await sign(a, "row", 150, "hidden words");
    expect(await readBook(b, "row", 150)).toEqual({ open: false });
    expect(await asPerson(b, async (db) => (await db.query("select * from notes where place_kg = 150 and lift='row'")).rows)).toEqual([]);
  });
  it("cannot be signed by someone who has not been there, even straight in the database", async () => {
    const b = await at("row", 100);
    expect(await signBook(b, "row", 120, "B", "hello")).toHaveProperty("problem");
    await expect(asPerson(b, (db) => db.query("insert into notes (author_id,lift,place_kg,signed_as,body,status) values (me(),'row',120,'B','x','shown')"))).rejects.toThrow(/row-level/);
    const a = await at("row", 100);
    await expect(asPerson(b, (db) => db.query("insert into notes (author_id,lift,place_kg,signed_as,body,status) values ($1,'row',100,'B','x','shown')", [a]))).rejects.toThrow(/row-level/);
    await expect(asPerson(b, (db) => db.query("update notes set body = 'x'"))).rejects.toThrow(/permission denied/);
  });
  it("still finds your own note under hundreds of newer ones", async () => {
    const a = await at("row", 140); await sign(a, "row", 140, "The old one.");
    await raw("update notes set created_at = now() - interval '1 year' where author_id = $1", [a]);
    await raw(`with p as (insert into people (hevy_id) select 'many-' || g from generate_series(1, 230) g returning id)
      insert into notes (author_id, lift, place_kg, signed_as, body, status) select id, 'row', 140, 'N', 'newer', 'shown' from p`);
    const b = await readBook(a, "row", 140); if (!b.open) throw new Error("closed");
    expect(b.mine?.body).toBe("The old one."); expect(b.notes.filter((n) => n.mine)).toHaveLength(1); expect(b.notes).toHaveLength(201);
    await raw("delete from people where hevy_id like 'many-%'"); await raw("delete from notes where lift = 'row' and place_kg = 140");
  });
  it("takes one signature each, also when tapped five times", async () => {
    const a = await at("row", 60);
    const tries = await Promise.all(Array.from({ length: 5 }, () => signBook(a, "row", 60, "A", "tap")));
    expect(tries.filter((t) => "id" in t)).toHaveLength(1);
    const mine = (await myNotes(a))[0]!;
    expect(await takeDown(await at("row", 60), mine.id)).toBe(false);
    expect(await takeDown(a, mine.id)).toBe(true);
    await sign(a, "row", 60, "again");
  });
  it("hides a note when its log goes away and brings it back with it", async () => {
    const a = await person(), b = await at("press", 60);
    const w = await log(a, "press", 60); await sign(a, "press", 60, "here");
    const check = () => asWorker((db) => db.query("select check_notes($1)", [a]));
    await unlog(a, w); await check();
    expect(await bodies(b, "press", 60)).toEqual([]);
    expect((await myNotes(a))[0]).toMatchObject({ lapsed: true });
    await log(a, "press", 70); await check();
    expect(await bodies(b, "press", 60)).toEqual(["here"]);
  });
  it.each([["", "A"], ["x".repeat(281), "A"], ["hi", ""], ["hi", "n".repeat(41)], [" \u200b\n", "A"], ["see www.x.com", "A"]])("refuses %j signed %j", async (text, name) => {
    expect(await signBook(await at("dip", 0), "dip", 0, name, text)).toHaveProperty("problem");
  });
});

describe("keeping it kind", () => {
  it("a held note waits for the keeper; only its writer sees it", async () => {
    const a = await at("press", 100), b = await at("press", 100);
    const n = await sign(a, "press", 100, "сделал это");
    expect(n.status).toBe("waiting");
    expect(await bodies(b, "press", 100)).toEqual([]); expect(await bodies(a, "press", 100)).toEqual(["сделал это"]);
    expect((await forKeeper()).notes.map((x) => x.id)).toContain(n.id);
    await decideNote(n.id, true); expect(await bodies(b, "press", 100)).toEqual(["сделал это"]);
    await decideNote(n.id, false); expect(await bodies(b, "press", 100)).toEqual([]);
    expect((await myNotes(a))[0]!.status).toBe("refused");
  });
  it("one report hides it for the reporter, two for everyone until it is looked at", async () => {
    const [a, b, c, d] = await Promise.all([1, 2, 3, 4].map(() => at("press", 90)));
    const n = await sign(a!, "press", 90, "borderline");
    expect(await reportNote(b!, n.id, "rude")).toBe(true); await reportNote(b!, n.id, "rude again");
    expect(await bodies(b!, "press", 90)).toEqual([]); expect(await bodies(c!, "press", 90)).toEqual(["borderline"]);
    await reportNote(c!, n.id, "rude"); expect(await bodies(d!, "press", 90)).toEqual([]);
    expect((await forKeeper()).notes.find((x) => x.id === n.id)!.reasons).toEqual(["rude", "rude"]);
    await decideNote(n.id, true); expect(await bodies(d!, "press", 90)).toEqual(["borderline"]);
    expect((await forKeeper()).notes.find((x) => x.id === n.id)).toBeUndefined();
  });
  it("cannot be used on yourself or on books you cannot read", async () => {
    const a = await at("press", 110), far = await at("press", 20); const n = await sign(a, "press", 110);
    expect(await reportNote(a, n.id, "me")).toBe(false); expect(await reportNote(far, n.id, "?")).toBe(false); expect(await blockAuthor(far, n.id)).toBe(false);
  });
  it("blocking hides both people from each other, in every book", async () => {
    const a = await at("press", 120), b = await at("press", 120);
    const n = await sign(a, "press", 120, "from a"); await sign(a, "press", 50, "also a"); await sign(b, "press", 120, "from b");
    await blockAuthor(b, n.id);
    expect(await bodies(b, "press", 120)).toEqual(["from b"]); expect(await bodies(b, "press", 50)).not.toContain("also a");
    expect(await bodies(a, "press", 120)).toEqual(["from a"]);
  });
  it("a closed letter report keeps no copy of the letter", async () => {
    const a = await person(), b = await at("bench", 60);
    const l = await leaveLetter(a, { lift: "bench", kg: 60, toSelf: false, from: "x", to: "y", text: "nasty" }); if ("problem" in l) throw new Error();
    await pickUpLetter(b, l.link!); await openLetter(b, l.id); await reportLetter(b, l.id, "nasty");
    const r = (await forKeeper()).letters.find((x) => x.text === "nasty")!; expect(r).toBeDefined();
    await closeReport(r.id);
    expect(await raw("select from reports where id = $1 and evidence is not null", [r.id])).toHaveLength(0);
  });
});

describe("leaving", () => {
  it("signatures go, or stay without any tie to the person", async () => {
    const reader = await at("hip-thrust", 100), a = await at("hip-thrust", 100), b = await at("hip-thrust", 100);
    await sign(a, "hip-thrust", 100, "gone"); await sign(b, "hip-thrust", 100, "stays"); await sign(b, "hip-thrust", 60, "обычно");
    await leave(a, { notes: false, letters: false }); await leave(b, { notes: true, letters: false });
    expect(await bodies(reader, "hip-thrust", 100)).toEqual(["stays"]);
    expect(await raw("select author_id from notes where body in ('gone','stays','обычно')")).toEqual([{ author_id: null }]);
  });
});

describe("the screen", () => {
  const v = (s: string) => screen("A", s).verdict;
  it.each(["Three years for this one.", "Holy shit that was heavy", "Fuck, finally!", "100kg at 71 years old, 2026-12-25", "My coach Dick said I would never", "Scunthorpe barbell club was here", "Analysed my form for months",
    "Lo logré, mamá. Año nuevo, peso nuevo", "Kaya mo yan, bes!", "Größer als gedacht", "1. warm up 2. lift 3. cry", "5x5 @ 100 kg, 3 min rest", "Grateful. So. Damn. Grateful.", "I started at 20kg, 3 sets of 10 reps", "100 105 110 and done", "Lagos, Nigeria. First plate.", "a b c easy as 1 2 3"])("lets %j through or at worst holds it, never refuses", (s) => {
    expect(v(s)).not.toBe("no");
  });
  it.each(["Lagos, Nigeria. First plate.", "Three years for this one.", "Holy shit that was heavy", "Fuck, finally!", "Scunthorpe barbell club was here", "Lo logré, mamá. Año nuevo, peso nuevo", "Kaya mo yan, bes!", "5x5 @ 100 kg, 3 min rest", "Grateful. So. Damn. Grateful.", "Analysed my form for months"])("shows %j", (s) => expect(v(s)).toBe("yes"));
  it.each(["you are a retard", "k i l l yourself", "kill your self", "kys", "KYS!!!", "n1gg3r", "f a g g o t", "fuck you all", "I want to die", "ｎｉｇｇｅｒ", "niiigger", "go k.y.s", "你好", "💪💪", "sexy", "vete puta"])("holds %j", (s) => expect(v(s)).toBe("hold"));
  it.each(["http://x.y", "buy at gains.shop", "gains (dot) com", "mail me a@b.co", "call 0917 123 4567", "+34 600-123-456", "follow @gymguy99", "add me on Telegram"])("refuses %j with a reason", (s) => expect(v(s)).toBe("no"));
  it("reads the name too", () => expect(screen("www.spam.com", "hi").verdict).toBe("no"));
  it("stays quick on hostile input", () => {
    const t = Date.now();
    for (const s of ["a ".repeat(140), "a.".repeat(140), "@".repeat(280), "1 ".repeat(140), "aa".repeat(140), "a-".repeat(140)]) screen(s, s);
    expect(Date.now() - t).toBeLessThan(200);
  });
});
