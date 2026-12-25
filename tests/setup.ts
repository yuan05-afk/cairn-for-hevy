import { randomBytes } from "node:crypto";
import { rmSync } from "node:fs";
import type { TestProject } from "vitest/node";
import { startPostgres } from "../dev/postgres.ts";

export default async function setup(project: TestProject) {
  rmSync(".dev/test-db", { recursive: true, force: true });
  const db = await startPostgres("test-db", 4206, { fresh: true });
  project.provide("appUrl", db.appUrl);
  project.provide("ownerUrl", db.ownerUrl);
  project.provide("sealingKey", randomBytes(32).toString("base64"));
  return () => db.stop();
}
declare module "vitest" {
  export interface ProvidedContext { appUrl: string; ownerUrl: string; sealingKey: string }
}
