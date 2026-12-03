import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against the REAL server (Hono + PGlite) with a fresh database per run,
 * the offline scripted agent (AI_MODE=mock) and sandboxed channels — no external service is called.
 * Webhook secrets below are throw-away test values, not real credentials.
 */
const PORT = Number(process.env.E2E_PORT ?? 8790);
export const BASE = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  reporter: [["list"], ["json", { outputFile: "test-results/results.json" }], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL: BASE, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "api", testMatch: /api-.*\.spec\.ts/ },
    { name: "desktop", testMatch: /ui-(widget|dashboard)\.spec\.ts/, use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testMatch: /ui-mobile\.spec\.ts/, use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node -e \"require('fs').rmSync('.data/e2e',{recursive:true,force:true})\" && npx tsx server/src/index.ts",
    url: `${BASE}/healthz`,
    reuseExistingServer: false,
    timeout: 90_000,
    env: {
      NODE_ENV: "test",
      PORT: String(PORT),
      PUBLIC_BASE_URL: BASE,
      DATA_DIR: ".data/e2e",
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? "", // set to run the suite on real PostgreSQL
      AI_MODE: "mock",
      ANTHROPIC_API_KEY: "",
      CHANNEL_SANDBOX: "true",
      ADMIN_EMAIL: "allen@test.local",
      ADMIN_PASSWORD: "Test-Password-123",
      ADMIN_NAME: "Allen",
      FB_APP_SECRET: "e2e-fb-secret",
      FB_VERIFY_TOKEN: "e2e-verify-token",
      FB_PAGE_ACCESS_TOKEN: "",
      ZALO_APP_ID: "e2e-zalo-app",
      ZALO_OA_SECRET_KEY: "e2e-zalo-oa-secret",
      ZALO_OA_ACCESS_TOKEN: "",
      JOBS_INTERVAL_MINUTES: "0",
      JOBS_SECRET: "e2e-jobs-secret",
      CHAT_RATE_LIMIT_PER_MINUTE: "1000",
      LOGIN_RATE_LIMIT: "1000",
    },
  },
});
