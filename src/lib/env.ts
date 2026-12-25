/** Settings, read when first used so a build needs no secrets. */
const read = (name: string, fallback?: string): string => {
  const v = process.env[name] || fallback;
  if (!v) throw new Error(`Missing setting: ${name}`);
  return v;
};

export const env = {
  get databaseUrl() { return read("DATABASE_URL"); },
  /** 32 random bytes, base64. Losing it means losing every sealed letter. */
  get sealingKey() { return read("SEALING_KEY"); },
  get siteUrl() { return read("SITE_URL").replace(/\/$/, ""); },
  /** False until the site has its own Hevy app. The front page then says so instead of failing. */
  get canConnect() { return Boolean(process.env.HEVY_CLIENT_ID && process.env.HEVY_CLIENT_SECRET); },
  get hevyClientId() { return read("HEVY_CLIENT_ID"); },
  get hevyClientSecret() { return read("HEVY_CLIENT_SECRET"); },
  get hevyWeb() { return read("HEVY_WEB_URL", "https://hevy.com"); },
  get hevyApi() { return read("HEVY_API_URL", "https://api.hevyapp.com"); },
  get cronSecret() { return read("CRON_SECRET"); },
  /** Hevy user ids allowed to read reported and waiting notes. */
  get keepers() { return (process.env.KEEPER_HEVY_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean); },
  get contact() { return process.env.CONTACT_EMAIL ?? ""; },
};
