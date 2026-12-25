import { randomUUID } from "node:crypto";
import pg from "pg";
import { describe, expect, inject, it } from "vitest";
import { asPerson, asWorker } from "@/lib/db";
import { blockSender, burnLetter, leaveLetter, letterAtLink, lettersForMe, lettersFromMe, openLetter, pickUpLetter, reportLetter, tellSender } from "@/lib/letters";
import { hashToken, seal, unseal } from "@/lib/seal";
import { log, person, raw, unlog } from "./helpers";

const SECRET = "I knew you would. Love, Dad";
const draft = { lift: "bench", kg: 60, toSelf: false, from: "Dad", to: "Ana", text: SECRET };

async function send(from: string, over: Partial<typeof draft> = {}) {
  const r = await leaveLetter(from, { ...draft, ...over });
  if ("problem" in r) throw new Error(r.problem);
  return { id: r.id, link: r.link! };
}

describe("a letter for someone else", () => {
  it("opens from a matching logged set, and from nothing less", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad);

    expect(await openLetter(ana, id)).toBeUndefined(); // has not picked it up
    expect(await pickUpLetter(ana, link)).toBe(id);
    expect(await openLetter(ana, id)).toBeUndefined(); // no log at all
    await log(ana, "bench", 55);
    expect(await openLetter(ana, id)).toBeUndefined(); // one step short
    await log(ana, "squat", 200);
    expect(await openLetter(ana, id)).toBeUndefined(); // another lift
    expect((await lettersForMe(ana))[0]).toMatchObject({ id, ready: false, opened_at: null });

    await log(ana, "bench", 60);
    expect((await lettersForMe(ana))[0]).toMatchObject({ ready: true });
    expect(await openLetter(ana, id)).toEqual({ text: SECRET, from: "Dad" });
  });

  it("never lists the text, not even sealed", async () => {
    const [dad, ana] = [await person(), await person()];
    const { link } = await send(dad);
    await pickUpLetter(ana, link);
    const everything = JSON.stringify([await letterAtLink(null, link), await letterAtLink(ana, link), await lettersForMe(ana), await lettersFromMe(dad)]);
    expect(everything).not.toContain("knew");
    expect(everything).not.toContain("sealed");
  });

  it("stays shut for the sender and for strangers, even at the right weight", async () => {
    const [dad, ana, stranger] = [await person(), await person(), await person()];
    for (const p of [dad, ana, stranger]) await log(p, "bench", 100);
    const { id, link } = await send(dad);
    expect(await pickUpLetter(dad, link)).toBeNull();
    expect(await openLetter(dad, id)).toBeUndefined();
    await pickUpLetter(ana, link);
    expect(await pickUpLetter(stranger, link)).toBeNull();
    expect(await openLetter(stranger, id)).toBeUndefined();
    expect(await openLetter(ana, id)).toMatchObject({ text: SECRET });
  });

  it("goes to one person when many follow the link at the same moment", async () => {
    const dad = await person();
    const { link } = await send(dad);
    const crowd = await Promise.all(Array.from({ length: 12 }, () => person()));
    const got = await Promise.all(crowd.map((p) => pickUpLetter(p, link)));
    expect(got.filter(Boolean)).toHaveLength(1);
  });

  it("locks again if the log is deleted before opening, and stays read once read", async () => {
    const [dad, ana] = [await person(), await person()];
    const a = await send(dad), b = await send(dad);
    await pickUpLetter(ana, a.link); await pickUpLetter(ana, b.link);
    const workout = await log(ana, "bench", 60);
    expect(await openLetter(ana, a.id)).toBeDefined();
    await unlog(ana, workout);
    expect(await openLetter(ana, a.id)).toBeDefined();
    expect(await openLetter(ana, b.id)).toBeUndefined();
  });

  it("locks when a workout is edited down", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad); await pickUpLetter(ana, link);
    const workout = await log(ana, "bench", 60);
    await log(ana, "bench", 50, workout);
    expect(await openLetter(ana, id)).toBeUndefined();
  });

  it("tells the sender nothing until the reader chooses to", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad); await pickUpLetter(ana, link);
    expect(await tellSender(ana, id)).toBe(false); // nothing to tell yet
    await log(ana, "bench", 60); await openLetter(ana, id);
    const [seen] = await lettersFromMe(dad);
    expect(seen).toMatchObject({ picked_up: true, told_at: null });
    expect(Object.keys(seen!)).not.toContain("opened_at");
    expect(JSON.stringify(seen)).not.toContain(ana);
    expect(await tellSender(ana, id)).toBe(true);
    expect((await lettersFromMe(dad))[0]!.told_at).toBeInstanceOf(Date);
  });

  it("can be taken back until it is opened, and only by its sender", async () => {
    const [dad, ana] = [await person(), await person()];
    const a = await send(dad), b = await send(dad);
    expect(await burnLetter(ana, a.id)).toBe(false);
    expect(await burnLetter(dad, a.id)).toBe(true);
    expect(await raw("select from letter_contents where letter_id = $1", [a.id])).toHaveLength(0);
    await pickUpLetter(ana, b.link); await log(ana, "bench", 60); await openLetter(ana, b.id);
    expect(await burnLetter(dad, b.id)).toBe(false);
  });

  it("opens for lifts done with help, where less is higher", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad, { lift: "pull-up", kg: 0 }); await pickUpLetter(ana, link);
    await log(ana, "pull-up", -10); expect(await openLetter(ana, id)).toBeUndefined();
    await log(ana, "pull-up", 0); expect(await openLetter(ana, id)).toBeDefined();
  });
});

describe("a letter to yourself", () => {
  it("cannot be read back before you get there", async () => {
    const me = await person(); await log(me, "bench", 80);
    const r = await leaveLetter(me, { ...draft, toSelf: true, kg: 100 });
    if ("problem" in r) throw new Error();
    expect(r.link).toBeNull();
    expect(await openLetter(me, r.id)).toBeUndefined();
    await log(me, "bench", 100);
    expect(await openLetter(me, r.id)).toMatchObject({ text: SECRET });
  });
  it("is refused at a weight you have already reached", async () => {
    const me = await person(); await log(me, "bench", 80);
    expect(await leaveLetter(me, { ...draft, toSelf: true, kg: 80 })).toHaveProperty("problem");
  });
});

describe("bad letters", () => {
  it.each([
    [{ text: "" }], [{ text: " \n\u200b " }], [{ text: "x".repeat(4001) }], [{ to: "" }], [{ from: "n".repeat(41) }],
    [{ lift: "curl" }], [{ kg: 61 }], [{ kg: NaN }], [{ lift: "constructor" }],
  ])("refuses %j", async (over) => {
    expect(await leaveLetter(await person(), { ...draft, ...over })).toHaveProperty("problem");
  });
  it("keeps every language, emoji and line break whole", async () => {
    const [dad, ana] = [await person(), await person()]; await log(ana, "bench", 60);
    const text = "Mahal kita, anak 💪🏽\n\nПривет\nمرحبا\n'; drop table letters; -- <script>";
    const { id, link } = await send(dad, { text }); await pickUpLetter(ana, link);
    expect((await openLetter(ana, id))!.text).toBe(text);
  });
  it("sent again after a lost signal is still one letter, and nobody else's id can be claimed", async () => {
    const [dad, other] = [await person(), await person()];
    const same = { ...draft, id: randomUUID(), link: "A".repeat(16) + randomUUID().replaceAll("-", "").slice(0, 16) };
    const got = await Promise.all([1, 2, 3].map(() => leaveLetter(dad, same)));
    for (const g of got) expect(g).toEqual({ id: same.id, link: same.link });
    expect(await lettersFromMe(dad)).toHaveLength(1);
    await expect(leaveLetter(other, { ...same, link: undefined })).rejects.toThrow();
  });
  it("stops at 20 a day, also when sent all at once", async () => {
    const dad = await person();
    const all = await Promise.all(Array.from({ length: 25 }, () => leaveLetter(dad, draft)));
    expect(all.filter((r) => "id" in r)).toHaveLength(20);
  });
  it("a wrong link or id gives nothing", async () => {
    const me = await person();
    expect(await letterAtLink(me, "nope")).toBeUndefined();
    expect(await pickUpLetter(me, "nope")).toBeNull();
    expect(await openLetter(me, randomUUID())).toBeUndefined();
  });
});

describe("the database itself", () => {
  it("refuses the text to a hand-written query, whoever asks", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad); await pickUpLetter(ana, link);
    for (const p of [dad, ana, null]) {
      const rows = await asPerson(p, async (db) => (await db.query("select * from letter_contents where letter_id = $1", [id])).rows);
      expect(rows).toEqual([]);
    }
    await expect(asWorker((db) => db.query("select * from letter_contents"))).rejects.toThrow(/permission denied/);
    await expect(asWorker((db) => db.query("select * from letters"))).rejects.toThrow(/permission denied/);
  });

  it("will not let the site mark a letter opened, move it, or invent a log", async () => {
    const [dad, ana] = [await person(), await person()];
    const { id, link } = await send(dad); await pickUpLetter(ana, link);
    await expect(asPerson(ana, (db) => db.query("update letters set opened_at = now() where id = $1", [id]))).rejects.toThrow(/row-level security/);
    await expect(asPerson(ana, (db) => db.query("update letters set place_kg = 20 where id = $1", [id]))).rejects.toThrow(/permission denied/);
    await expect(asPerson(ana, (db) => db.query("insert into marks values ($1,'w','bench',100,100,now())", [ana]))).rejects.toThrow(/permission denied/);
    await expect(asPerson(ana, (db) => db.query("select * from connections"))).rejects.toThrow(/permission denied/);
    await expect(asPerson(ana, (db) => db.query("select * from sessions"))).rejects.toThrow(/permission denied/);
    await expect(asPerson(ana, (db) => db.query("select reached($1, 'bench', 20::smallint)", [dad]))).rejects.toThrow(/permission denied/);
  });

  it("gives the site's login nothing before it says who is asking", async () => {
    const db = new pg.Client({ connectionString: inject("appUrl") }); await db.connect();
    try {
      for (const t of ["people", "letters", "letter_contents", "connections", "marks", "notes"])
        await expect(db.query(`select * from ${t}`)).rejects.toThrow(/permission denied/);
    } finally { await db.end(); }
  });

  it("holds only sealed text, and it cannot be moved or altered", async () => {
    const dad = await person();
    const { id } = await send(dad);
    const [row] = await raw<{ sealed: Buffer }>("select sealed from letter_contents where letter_id = $1", [id]);
    expect(row!.sealed.toString("latin1")).not.toContain("knew");
    expect(unseal(`letter:${id}`, row!.sealed)).toBe(SECRET);
    expect(() => unseal(`letter:${randomUUID()}`, row!.sealed)).toThrow();
    const bent = Buffer.from(row!.sealed); bent[bent.length - 1]! ^= 1;
    expect(() => unseal(`letter:${id}`, bent)).toThrow();
    expect(seal("x", "same").equals(seal("x", "same"))).toBe(false);
  });

  it("stores links only as hashes", async () => {
    const { id, link } = await send(await person());
    const [row] = await raw("select link_hash from letters where id = $1", [id]);
    expect(row.link_hash.equals(hashToken(link))).toBe(true);
  });
});

describe("report and block", () => {
  it("blocking hides that sender's letters and stops new ones", async () => {
    const [bad, ana] = [await person(), await person()]; await log(ana, "bench", 60);
    const a = await send(bad), b = await send(bad);
    await pickUpLetter(ana, a.link); await openLetter(ana, a.id);
    expect(await blockSender(ana, a.id)).toBe(true);
    expect(await lettersForMe(ana)).toEqual([]);
    expect(await openLetter(ana, a.id)).toBeUndefined();
    expect(await pickUpLetter(ana, b.link)).toBeNull();
  });
  it("a report carries the text only if the reader could read it", async () => {
    const [bad, ana, other] = [await person(), await person(), await person()];
    const { id, link } = await send(bad); await pickUpLetter(ana, link);
    expect(await reportLetter(other, id, "nosy")).toBe(false);
    expect(await reportLetter(ana, id, "unwanted")).toBe(true);
    expect((await raw("select evidence from reports where letter_id = $1", [id]))[0].evidence).toBeNull();
    const second = await send(bad); await pickUpLetter(ana, second.link); await log(ana, "bench", 60); await openLetter(ana, second.id);
    await reportLetter(ana, second.id, "threat"); await reportLetter(ana, second.id, "threat again");
    const kept = await raw("select evidence from reports where letter_id = $1", [second.id]);
    expect(kept).toHaveLength(1);
    expect(unseal(`report:${second.id}`, kept[0].evidence)).toBe(SECRET);
  });
});
