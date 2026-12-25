/** Everything on this computer: PostgreSQL (4205), a stand-in for Hevy (4201) and the site (4200). */
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { makeWorkout, startHevy } from "./hevy.ts";
import { startPostgres } from "./postgres.ts";

// Windows lets you open "documents" when the folder is "Documents". Next.js then loads React twice
// and the build fails with "useContext of null". Always work from the name on disk.
process.chdir(realpathSync.native("."));

const production = process.argv.includes("--production");
if (production) {
  const built = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" });
  if (built.status !== 0) process.exit(1);
}
mkdirSync(".dev", { recursive: true });
const keyFile = ".dev/sealing-key";
if (!existsSync(keyFile)) writeFileSync(keyFile, randomBytes(32).toString("base64"));

const db = await startPostgres("db", 4205);
const site = "http://localhost:4200";
const hevy = await startHevy(4201, { webhookUrl: `${site}/api/hevy` });

// Fixed ids, so signing in after a restart is the same person.
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const weeks = (n: number) => new Date(Date.now() - n * 7 * 86400_000);
const lb = (n: number) => n * 0.45359237;
hevy.add("steady-kg", "three years of barbell training in kilos", "kg", Array.from({ length: 460 }, (_, i) => {
  const t = 1 - i / 460, w = (from: number, to: number) => Math.round((from + (to - from) * t) / 2.5) * 2.5;
  const at = weeks(i * 0.34);
  return i % 3 === 0 ? makeWorkout(at, { squat: [{ type: "warmup", weight_kg: 20, reps: 10 }, { weight_kg: w(40, 142.5), reps: 5 }], row: [{ weight_kg: w(30, 90), reps: 8 }] })
    : i % 3 === 1 ? makeWorkout(at, { bench: [{ weight_kg: w(30, 100), reps: 3 }, { type: "failure", weight_kg: w(30, 100) + 10, reps: 0 }], pullUp: t > 0.4 ? [{ reps: 6 }] : [], pullUpHelp: [{ weight_kg: w(50, 10), reps: 8 }] })
    : makeWorkout(at, { deadlift: [{ weight_kg: w(60, 180), reps: 3 }], press: [{ weight_kg: w(20, 60), reps: 5 }] });
}), id(1));
hevy.add("pounds", "half a year in pounds, with dumbbells", "lbs", Array.from({ length: 70 }, (_, i) => makeWorkout(weeks(i * 0.36),
  { bench: [{ weight_kg: lb(130 - i), reps: 5 }], dumbbell: [{ weight_kg: lb(50), reps: 8 }], legPress: [{ weight_kg: lb(270), reps: 10 }] })), id(2));
hevy.add("first-day", "a new account with no workouts", "kg", [], id(3));
hevy.add("beginner", "two weeks in, only the empty bar", "kg", [makeWorkout(weeks(1), { squat: [{ weight_kg: 20, reps: 8 }], bench: [{ type: "warmup", weight_kg: 20, reps: 8 }] })], id(4));
hevy.add("machines", "trains only on things Cairn has no books for", "kg", [], id(5));

// Tests and trailers can add a set by hand: POST /lift {"who":"pounds","lift":"bench","kg":61.3,"reps":1}
createServer(async (req, res) => {
  const parts: Buffer[] = []; for await (const p of req) parts.push(p as Buffer);
  const b = JSON.parse(Buffer.concat(parts).toString() || "{}"); 
  if (req.url === "/add") { hevy.add(b.username, "added by a test", b.unit ?? "kg", (b.workouts ?? []).map((w: { weeksAgo: number; lifts: object }) => makeWorkout(weeks(w.weeksAgo), w.lifts))); return res.end("ok"); }
  const who = [...hevy.accounts.values()].find((a) => a.username === b.who);
  if (!who) { res.statusCode = 404; return res.end(); }
  if (req.url === "/lift") { const w = makeWorkout(new Date(), { [b.lift]: [{ type: b.type ?? "normal", weight_kg: b.kg, reps: b.reps ?? 1 }] }); hevy.save(who, w); if (b.webhook) await hevy.webhook(who, w.id); res.end(w.id); }
  else if (req.url === "/unlift") { hevy.remove(who, b.id); res.end("ok"); }
  else if (req.url === "/disconnect") { hevy.disconnect(who); res.end("ok"); }
  else if (req.url === "/down") { hevy.control.down = b.down; res.end("ok"); }
  else { res.statusCode = 404; res.end(); }
}).listen(4202, "127.0.0.1");

const extra = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const real = process.argv.includes("--real-hevy") && /HEVY_CLIENT_ID=\S/.test(extra);
const settings = {
  DATABASE_URL: process.env.TRY_DATABASE_URL || db.appUrl, SEALING_KEY: readFileSync(keyFile, "utf8").trim(), SITE_URL: site, CRON_SECRET: "dev",
  ...(real ? {} : { HEVY_CLIENT_ID: "cairn-test", HEVY_CLIENT_SECRET: "test-secret", HEVY_WEB_URL: "http://localhost:4201", HEVY_API_URL: "http://localhost:4201", KEEPER_HEVY_IDS: id(1) }),
};
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", production ? "start" : "dev", "-p", "4200"], { stdio: "inherit", env: { ...process.env, ...settings } });
console.log(`Hevy: ${real ? "the real one" : "stand-in on 4201"}. Site: ${site}`);

let stopping = false;
const stop = async () => { if (stopping) return; stopping = true; next.kill(); await hevy.stop(); await db.stop(); process.exit(0); };
process.on("SIGINT", stop); process.on("SIGTERM", stop); next.on("exit", stop);
