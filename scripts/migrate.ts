/** Applies db/*.sql in order, once each, as the owner of the database. */
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";

const dir = new URL("../db/", import.meta.url);

export async function migrate(ownerUrl: string, appPassword: string) {
  const db = new pg.Client({ connectionString: ownerUrl });
  await db.connect();
  try {
    await db.query("select pg_advisory_lock(4200)");
    await db.query("create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await db.query("select name from migrations")).rows.map((r) => r.name));
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await db.query("begin");
      await db.query(readFileSync(new URL(name, dir), "utf8"));
      await db.query("insert into migrations (name) values ($1)", [name]);
      await db.query("commit");
      console.log(`applied ${name}`);
    }
    const { rowCount } = await db.query("select from pg_roles where rolname = 'cairn_app'");
    const verb = rowCount ? "alter" : "create";
    await db.query(`${verb} role cairn_app login noinherit password ${pg.escapeLiteral(appPassword)}`);
    await db.query("grant cairn_web, cairn_worker to cairn_app with inherit false, set true");
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  } finally {
    await db.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { OWNER_DATABASE_URL, APP_DATABASE_PASSWORD } = process.env;
  if (!OWNER_DATABASE_URL || !APP_DATABASE_PASSWORD) throw new Error("Set OWNER_DATABASE_URL and APP_DATABASE_PASSWORD");
  await migrate(OWNER_DATABASE_URL, APP_DATABASE_PASSWORD);
}
