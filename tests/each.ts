import { afterAll, inject } from "vitest";
import { pool } from "@/lib/db";

process.env.DATABASE_URL = inject("appUrl");
process.env.SEALING_KEY = inject("sealingKey");
process.env.SITE_URL = "http://localhost:4200";
process.env.HEVY_CLIENT_ID = "cairn-test";
process.env.HEVY_CLIENT_SECRET = "test-secret";
process.env.CRON_SECRET = "test-cron";
afterAll(async () => { await pool().end(); (globalThis as { cairnPool?: unknown }).cairnPool = undefined; });
