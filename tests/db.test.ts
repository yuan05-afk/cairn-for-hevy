import { expect, it } from "vitest";
import { asPerson, asWorker, workerAtOnce } from "@/lib/db";
import { raw } from "./helpers";

const who = (sql = "select current_user as role, current_setting('app.person', true) as person") => sql;
it("acts as the person asked for, whatever characters the id holds, and forgets them after", async () => {
  for (const id of ["", "0b6e0d9e-7d0c-4a57-9b7e-5a4f2f6d1c11", "x'; reset role; --", "back\\slash'"]) {
    expect(await asPerson(id, async (db) => (await db.query(who())).rows[0])).toEqual({ role: "cairn_web", person: id });
  }
  expect((await asWorker(async (db) => (await db.query(who())).rows[0]))).toEqual({ role: "cairn_worker", person: "" });
});
it("a one-trip statement has only the worker's rights, and a failure leaves the connection usable", async () => {
  expect(await workerAtOnce("select current_user as role")).toEqual([{ role: "cairn_worker" }]);
  await expect(workerAtOnce("select count(*) from letter_contents")).rejects.toThrow(/permission denied/);
  for (let i = 0; i < 12; i++) expect(await workerAtOnce("select 1 as n")).toEqual([{ n: 1 }]);
  expect(await asPerson("", async (db) => (await db.query(who())).rows[0].role)).toBe("cairn_web");
});
it("fifty people taking from the Hevy budget at once never get more than there is", async () => {
  await raw("update hevy_budget set used = 0, paused_until = null, window_start = now()");
  const got = await Promise.all(Array.from({ length: 50 }, () => workerAtOnce<{ n: number }>("select take_hevy_calls(4, 90, 300) as n")));
  expect(got.reduce((s, r) => s + r[0]!.n, 0)).toBe(90); // 200 were wanted
});
