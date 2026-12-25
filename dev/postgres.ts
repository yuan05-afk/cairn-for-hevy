/** A real PostgreSQL in .dev/, only for this project. */
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";
import { migrate } from "../scripts/migrate.ts";

export async function startPostgres(name: string, port: number, { fresh = false } = {}) {
  const databaseDir = `.dev/${name}`;
  const server = new EmbeddedPostgres({
    databaseDir, port, user: "owner", password: "owner", persistent: !fresh,
    initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {}, onError: () => {},
  });
  const isNew = !existsSync(`${databaseDir}/PG_VERSION`);
  if (isNew) await server.initialise();
  await server.start();
  if (isNew) await server.createDatabase("cairn");
  const ownerUrl = `postgres://owner:owner@127.0.0.1:${port}/cairn`;
  await migrate(ownerUrl, "app");
  return { ownerUrl, appUrl: `postgres://cairn_app:app@127.0.0.1:${port}/cairn`, stop: () => server.stop() };
}
