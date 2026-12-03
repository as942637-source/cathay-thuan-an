import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
/** Repository root (works from server/src and server/dist). */
export const ROOT = path.resolve(here, "..", "..", "..");

// Minimal .env loader (no dependency). Real environment variables win.
const envFile = path.join(ROOT, ".env");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const env = (k: string, d = "") => (process.env[k] ?? d).trim();
const bool = (k: string, d = false) => {
  const v = env(k);
  return v === "" ? d : ["1", "true", "yes", "on"].includes(v.toLowerCase());
};

export const config = {
  env: env("NODE_ENV", "development"),
  isProd: env("NODE_ENV") === "production",
  port: Number(env("PORT", "8787")),
  publicBaseUrl: env("PUBLIC_BASE_URL", "http://localhost:8787"),
  officeCode: env("OFFICE_CODE", "thuan-an"),
  officeName: env("OFFICE_NAME", "Cathay Life Thuận An"),

  /** postgres://… (Supabase / any Postgres). Empty = embedded PGlite in DATA_DIR. */
  databaseUrl: env("DATABASE_URL"),
  databaseSsl: bool("DATABASE_SSL", true),
  dataDir: env("DATA_DIR", path.join(ROOT, ".data", "pglite")),

  /** Super-admin created on first start if no admin exists. */
  bootstrapAdminEmail: env("ADMIN_EMAIL"),
  bootstrapAdminPassword: env("ADMIN_PASSWORD"),
  bootstrapAdminName: env("ADMIN_NAME", "Allen"),

  /** AI */
  anthropicApiKey: env("ANTHROPIC_API_KEY"),
  anthropicModel: env("ANTHROPIC_MODEL", "claude-opus-5-5"),
  anthropicEffort: env("ANTHROPIC_EFFORT", "low") as "low" | "medium" | "high",
  /** "mock" forces the scripted offline agent even if a key is present (tests). */
  aiMode: env("AI_MODE", env("ANTHROPIC_API_KEY") ? "claude" : "mock") as "claude" | "mock",

  /** Channels — empty credentials = adapter runs in sandbox/mock mode and says so. */
  channelSandbox: bool("CHANNEL_SANDBOX", env("NODE_ENV") !== "production"),
  zalo: {
    appId: env("ZALO_APP_ID"),
    oaSecretKey: env("ZALO_OA_SECRET_KEY"),
    accessToken: env("ZALO_OA_ACCESS_TOKEN"),
    refreshToken: env("ZALO_OA_REFRESH_TOKEN"),
    appSecret: env("ZALO_APP_SECRET"),
  },
  facebook: {
    appSecret: env("FB_APP_SECRET"),
    verifyToken: env("FB_VERIFY_TOKEN"),
    pageAccessToken: env("FB_PAGE_ACCESS_TOKEN"),
    graphVersion: env("FB_GRAPH_VERSION", "v26.0"),
  },
  /** Messaging windows (hours since the user's last message) — see CHANNEL_INTEGRATION.md. */
  windows: {
    facebook: Number(env("FB_WINDOW_HOURS", "24")),
    zalo: Number(env("ZALO_WINDOW_HOURS", "48")),
    tiktok: Number(env("TIKTOK_WINDOW_HOURS", "48")),
  },
  tiktok: {
    appSecret: env("TIKTOK_APP_SECRET"),
    accessToken: env("TIKTOK_ACCESS_TOKEN"),
    businessId: env("TIKTOK_BUSINESS_ID"),
  },
  threads: {
    userId: env("THREADS_USER_ID"),
    accessToken: env("THREADS_ACCESS_TOKEN"),
  },

  /** Privacy */
  retentionDays: Number(env("RETENTION_DAYS", "365")),
  consentTextVersion: env("CONSENT_TEXT_VERSION", "2026-12-v1"),
  /** Background jobs: run in-process every N minutes (0 = only via POST /api/jobs/tick with JOBS_SECRET). */
  jobsIntervalMinutes: Number(env("JOBS_INTERVAL_MINUTES", "15")),
  jobsSecret: env("JOBS_SECRET"),
  /** IP rate limiting for public chat endpoints. */
  chatRateLimitPerMinute: Number(env("CHAT_RATE_LIMIT_PER_MINUTE", "20")),
  /** Failed-login protection: attempts per 15 minutes per IP and per e-mail. */
  loginRateLimit: Number(env("LOGIN_RATE_LIMIT", "10")),
  /** Set true only when the app runs behind exactly one reverse proxy that sets X-Forwarded-For. */
  trustProxy: bool("TRUST_PROXY", false),
};

export type AppConfig = typeof config;
