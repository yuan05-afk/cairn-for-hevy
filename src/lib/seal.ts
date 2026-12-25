/**
 * AES-256-GCM. Each thing gets its own key, derived from the master key and what it is
 * ("letter:<id>"), so a sealed text moved to another row can no longer be read.
 *
 * Layout: 12 bytes nonce, 16 bytes tag, then the text.
 */
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { env } from "./env.ts";

function keyFor(purpose: string): Buffer {
  const master = Buffer.from(env.sealingKey, "base64");
  if (master.length !== 32) throw new Error("SEALING_KEY must be 32 bytes in base64");
  return Buffer.from(hkdfSync("sha256", master, "cairn-v1", purpose, 32));
}

export function seal(purpose: string, text: string): Buffer {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), nonce);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]);
}

export function unseal(purpose: string, sealed: Buffer): string {
  const open = createDecipheriv("aes-256-gcm", keyFor(purpose), sealed.subarray(0, 12), { authTagLength: 16 });
  open.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([open.update(sealed.subarray(28)), open.final()]).toString("utf8");
}

/** Secrets that go in links and cookies. We store only the hash. */
export const newToken = () => randomBytes(24).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest();
