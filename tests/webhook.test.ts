import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/hevy/route";

const knock = () => POST(new Request("https://cairn.test/api/hevy", { method: "POST", headers: { "hevy-signature": "sha256=nope" }, body: "{}" }));
afterEach(() => vi.unstubAllEnvs());

it("turns a forged webhook away", async () => { vi.stubEnv("HEVY_CLIENT_SECRET", "a-secret"); vi.stubEnv("HEVY_CLIENT_ID", "an-id"); expect((await knock()).status).toBe(401); });
it("turns every webhook away, without breaking, before the site has a Hevy app", async () => { vi.stubEnv("HEVY_CLIENT_SECRET", ""); vi.stubEnv("HEVY_CLIENT_ID", ""); expect((await knock()).status).toBe(401); });
