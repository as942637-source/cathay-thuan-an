// Builds docs/TEST_REPORT.md from Playwright's JSON report (test-results/results.json) + unit test output.
// Usage: npm test ; npm run test:unit > test-results/unit.tap ; node tools/test-report.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const r = JSON.parse(readFileSync("test-results/results.json", "utf8"));
const rows = [];
const walk = (suite, path = []) => {
  const p = suite.title && !suite.title.endsWith(".ts") ? [...path, suite.title] : path;
  for (const s of suite.specs ?? []) for (const t of s.tests) {
    const res = t.results.at(-1) ?? {};
    rows.push({ file: s.file, group: p.join(" › "), title: s.title, project: t.projectName, status: res.status ?? t.status, ms: res.duration ?? 0, error: res.error?.message?.split("\n")[0] });
  }
  for (const c of suite.suites ?? []) walk(c, p);
};
for (const s of r.suites) walk(s);
const passed = rows.filter((x) => x.status === "passed").length;
const failed = rows.filter((x) => x.status !== "passed" && x.status !== "skipped");

let unit = "";
if (existsSync("test-results/unit.tap")) {
  const tap = readFileSync("test-results/unit.tap", "utf8");
  const pass = tap.match(/^# pass (\d+)/m)?.[1], fail = tap.match(/^# fail (\d+)/m)?.[1];
  const names = [...tap.matchAll(/^(ok|not ok) \d+ - (.+)$/gm)].map((m) => `| ${m[1] === "ok" ? "✅" : "❌"} | ${m[2]} |`);
  unit = `\n## Unit tests (\`npm run test:unit\`): ${pass} passed, ${fail} failed\n\n| | Test |\n|---|---|\n${names.join("\n")}\n`;
}

const md = `# Test report

Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`tools/test-report.mjs\`.

**Environment.** The real server (Hono + PGlite, a fresh database for each run), \`AI_MODE=mock\` (the offline scripted assistant uses the same tools and database as Claude), and sandboxed channels with throw-away webhook secrets. Chromium (Playwright ${r.config?.version ?? ""}); desktop 1280×720 and Pixel 7 mobile.

**What is not covered automatically.** Live Claude replies (they cost real API credit; run the same suite with \`AI_MODE=claude\` on staging), and real Zalo / Meta / TikTok delivery (no credentials yet). These paths report \`mock\` or \`not_configured\` and are tested for honesty.

## End-to-end (\`npm test\`): ${passed} passed, ${failed.length} failed, ${rows.length} total

| | Project | Area | Test | ms |
|---|---|---|---|---|
${rows.map((x) => `| ${x.status === "passed" ? "✅" : x.status === "skipped" ? "⏭" : "❌"} | ${x.project} | ${x.group || x.file} | ${x.title.replace(/\|/g, "/")} | ${x.ms} |`).join("\n")}
${failed.length ? "\n### Failures\n\n" + failed.map((x) => `- **${x.title}**: ${x.error ?? x.status}`).join("\n") + "\n" : ""}${unit}
## Coverage of the required test list

| Requirement | Covered by |
|---|---|
| Website chat | ui-widget (consent → chat → reload), api-chat |
| Vietnamese conversation / Chinese conversation | api-chat (vi part-time flow, zh conversation, language switch) |
| Full-time / part-time flow | api-chat |
| Candidate creation / duplicate detection | api-chat (record fields, phone merge) |
| Interview booking | api-chat (chat booking, slot picker, double-booking 409), ui-widget |
| Human takeover | api-privacy-safety (mode B → takeover → manager reply → return to AI) |
| Knowledge-base retrieval | api-chat (approved-only, conflict withholding) |
| Dashboard | ui-dashboard, api-channels-admin (pipeline, automation, analytics) |
| RBAC | api-channels-admin (office staff limits, CSRF, unauthenticated) |
| Consent / data deletion | api-privacy-safety (no-consent gate, withdraw, XÓA DỮ LIỆU, widget delete, export) |
| Zalo webhook / Facebook webhook | api-channels-admin (signatures, verify handshake, dedupe, honest delivery status) |
| API error handling | api-channels-admin (invalid JSON, validation, 404, jobs secret, static allow-list) |
| Mobile UI | ui-mobile (full-screen panel, 44 px targets, 16 px input, no horizontal overflow) |
| AI safety | api-privacy-safety (no guarantees, no invented policy, no eligibility claims, no cross-candidate leaks, human requests, stop after withdrawal, ID numbers); unit tests for the promise guard |
`;
writeFileSync("docs/TEST_REPORT.md", md);
console.log(`docs/TEST_REPORT.md: ${passed}/${rows.length} e2e passed`);
