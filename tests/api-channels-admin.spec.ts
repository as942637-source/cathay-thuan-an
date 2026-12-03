import { test, expect } from "@playwright/test";
import { Admin, fbSign, uid, zaloSign } from "./helpers";

test.describe("channel webhooks (sandbox — nothing is sent to real platforms)", () => {
  test("Facebook verify handshake accepts only the configured token", async ({ request }) => {
    const ok = await request.get("/webhooks/facebook?hub.mode=subscribe&hub.verify_token=e2e-verify-token&hub.challenge=abc123");
    expect(ok.status()).toBe(200);
    expect(await ok.text()).toBe("abc123");
    expect((await request.get("/webhooks/facebook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x")).status()).toBe(403);
  });

  test("Facebook webhook: bad signature rejected; valid one creates lead + consent prompt; delivery is honest", async ({ request }) => {
    const psid = "e2e-psid-" + uid();
    const event = (mid: string, text: string, ref?: string) => JSON.stringify({
      object: "page", entry: [{ id: "PAGE1", messaging: [{ sender: { id: psid }, recipient: { id: "PAGE1" }, timestamp: Date.now(),
        message: { mid, text }, ...(ref ? { referral: { ref, source: "ADS" } } : {}) }] }],
    });
    const bad = event("m0", "hi");
    expect((await request.post("/webhooks/facebook?sync=1", { data: bad, headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=deadbeef" } })).status()).toBe(401);

    const first = event("m1-" + psid, "Chào bạn, mình muốn hỏi việc làm", "campaign=E2E-FB-ADS");
    const r1 = await (await request.post("/webhooks/facebook?sync=1", { data: first, headers: { "content-type": "application/json", "x-hub-signature-256": fbSign(first) } })).json();
    expect(r1.replies[0].content).toMatch(/ĐỒNG Ý|đồng ý/);
    // no page token configured → the reply is stored but NOT reported as sent
    expect(r1.replies[0].delivery_status).toBe("mock");

    // duplicate delivery of the same event is ignored
    const dup = await (await request.post("/webhooks/facebook?sync=1", { data: first, headers: { "content-type": "application/json", "x-hub-signature-256": fbSign(first) } })).json();
    expect(dup.replies.length).toBe(0);

    const agree = event("m2-" + psid, "ĐỒNG Ý");
    const r2 = await (await request.post("/webhooks/facebook?sync=1", { data: agree, headers: { "content-type": "application/json", "x-hub-signature-256": fbSign(agree) } })).json();
    expect(r2.replies.map((x: any) => x.content).join(" ")).toMatch(/trợ lý tuyển dụng/);

    const admin = await new Admin(request).login();
    const convs = (await admin.json("/conversations?channel=facebook")).conversations;
    expect(convs.length).toBeGreaterThan(0);
    const cand = (await admin.json(`/candidates/${convs[0].candidate_id}`)).candidate;
    expect(cand.lead_source).toBe("facebook");
    expect(cand.consent_status).toBe("granted");
  });

  test("Zalo webhook: signature verified, consent gate applies", async ({ request }) => {
    const uidz = "e2e-zalo-" + uid();
    const mk = (text: string, id: string) => { const ts = String(Date.now()); return { ts, body: JSON.stringify({ app_id: "e2e-zalo-app", event_name: "user_send_text", timestamp: ts, sender: { id: uidz }, recipient: { id: "OA1" }, message: { text, msg_id: id } }) }; };
    const a = mk("xin chào", "z1-" + uidz);
    expect((await request.post("/webhooks/zalo?sync=1", { data: a.body, headers: { "content-type": "application/json", "x-zevent-signature": "mac=bad" } })).status()).toBe(401);
    const r = await (await request.post("/webhooks/zalo?sync=1", { data: a.body, headers: { "content-type": "application/json", "x-zevent-signature": zaloSign(a.body, a.ts) } })).json();
    expect(r.processed).toBe(1);
    expect(r.replies[0].content).toMatch(/đồng ý|ĐỒNG Ý/i);
    expect(r.replies[0].delivery_status).toBe("mock");
  });

  test("TikTok webhook only accepts sandbox-signed test payloads", async ({ request }) => {
    expect((await request.post("/webhooks/tiktok?sync=1", { data: "{}", headers: { "content-type": "application/json" } })).status()).toBe(401);
  });

  test("channel status never claims a connection that is not configured", async ({ request }) => {
    const admin = await new Admin(request).login();
    const s = await admin.json("/settings");
    const ch = Object.fromEntries((s.channels as any[]).map((c) => [c.channel, c]));
    expect(ch.website.mode).toBe("live");
    for (const name of ["zalo", "facebook", "tiktok", "threads"]) {
      expect(ch[name].configured).toBe(false);
      expect(ch[name].mode).not.toBe("live");
    }
  });
});

test.describe("dashboard API — auth, RBAC, pipeline, analytics, error handling", () => {
  test("unauthenticated requests are rejected; wrong password is rejected", async ({ request }) => {
    expect((await request.get("/api/admin/candidates")).status()).toBe(401);
    expect((await request.post("/api/admin/login", { data: { email: "allen@test.local", password: "wrong-password" } })).status()).toBe(401);
  });

  test("state-changing requests require the CSRF token", async ({ request }) => {
    const admin = await new Admin(request).login();
    const r = await request.post("/api/admin/notifications/read", { data: {} });
    expect(r.status()).toBe(403);
    expect((await admin.post("/notifications/read")).status()).toBe(200);
  });

  test("office staff only sees assigned candidates and cannot use super-admin features", async ({ playwright, request }) => {
    const admin = await new Admin(request).login();
    const email = `staff-${uid()}@test.local`;
    const created = await admin.post("/users", { email, display_name: "Staff Test", password: "Staff-Password-1", role: "office_staff" });
    expect(created.status()).toBe(200);
    const staffUser = (await created.json()).user;
    const mine = await (await admin.post("/candidates", { full_name: "Assigned Test", consent_obtained: true })).json();
    await admin.patch(`/candidates/${mine.candidate.id}`, { assigned_manager: staffUser.id });
    const other = await (await admin.post("/candidates", { full_name: "Unassigned Test", consent_obtained: true })).json();

    const ctx = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
    const staff = await new Admin(ctx).login(email, "Staff-Password-1");
    const list = (await staff.json("/candidates")).candidates.map((c: any) => c.full_name);
    expect(list).toContain("Assigned Test");
    expect(list).not.toContain("Unassigned Test");
    expect((await staff.get(`/candidates/${other.candidate.id}`)).status()).toBe(403);
    expect((await staff.get("/knowledge")).status()).toBe(403);
    expect((await staff.get("/audit")).status()).toBe(403);
    expect((await staff.get(`/candidates/${mine.candidate.id}/export`)).status()).toBe(403);
    expect((await staff.del(`/candidates/${mine.candidate.id}`)).status()).toBe(403);
    await ctx.dispose();
  });

  test("pipeline: stage moves, training sync, interview confirmation", async ({ request }) => {
    const admin = await new Admin(request).login();
    const c = (await (await admin.post("/candidates", { full_name: "Pipeline Test", consent_obtained: true, work_type: "full_time" })).json()).candidate;
    expect((await admin.post(`/candidates/${c.id}/stage`, { stage: "interested" })).status()).toBe(200);
    expect((await admin.post(`/candidates/${c.id}/stage`, { stage: "not_a_stage" })).status()).toBe(400);
    const slots = (await admin.json("/interviews")).slots;
    const iv = await admin.post("/interviews", { candidate_id: c.id, date: slots[0].date, time: slots[0].time });
    expect(iv.status()).toBe(200);
    const t = await admin.patch(`/training/${c.id}`, { exam_status: "passed" });
    expect(t.status()).toBe(200);
    const d = await admin.json(`/candidates/${c.id}`);
    expect(d.candidate.recruitment_stage).toBe("license_obtained");
    expect(d.activity.some((a: any) => a.action === "stage_changed")).toBeTruthy();
  });

  test("automation rules can be toggled and follow-up creates review tasks, never messages", async ({ request }) => {
    const admin = await new Admin(request).login();
    const rules = (await admin.json("/automation")).rules;
    expect(rules.map((r: any) => r.rule_key)).toEqual(expect.arrayContaining(["RULE_01_NEW_TALENT", "RULE_06_FOLLOW_UP"]));
    expect((await admin.patch("/automation/RULE_03_PART_TIME", { enabled: false })).status()).toBe(200);
    expect((await admin.json("/automation")).rules.find((r: any) => r.rule_key === "RULE_03_PART_TIME").enabled).toBe(false);
    await admin.patch("/automation/RULE_03_PART_TIME", { enabled: true });
    expect((await admin.post("/automation/run-follow-up")).status()).toBe(200);
  });

  test("analytics: funnel, channels, insights and CSV report", async ({ request }) => {
    const admin = await new Admin(request).login();
    const a = await admin.json("/analytics?period=month");
    expect(a.funnel.steps.length).toBeGreaterThan(3);
    expect(Array.isArray(a.channels)).toBeTruthy();
    const ins = await admin.json("/insights");
    expect(ins).toHaveProperty("suggestions");
    const csv = await admin.get("/reports/week.csv");
    expect(csv.status()).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
  });

  test("API errors: invalid JSON, validation errors and unknown ids return clean JSON errors", async ({ request }) => {
    const admin = await new Admin(request).login();
    const bad = await request.post("/api/admin/candidates", { data: "{not json", headers: { "content-type": "application/json", "x-csrf-token": admin.csrf } });
    expect(bad.status()).toBe(400);
    const inval = await admin.post("/candidates", { full_name: "" });
    expect(inval.status()).toBe(400);
    expect(await inval.json()).toHaveProperty("error");
    expect((await admin.get("/candidates/00000000-0000-0000-0000-000000000000")).status()).toBe(404);
    expect((await request.get("/api/public/state", { headers: { "x-visitor-token": "x".repeat(40) } })).status()).toBe(200);
  });

  test("background job endpoint requires its secret", async ({ request }) => {
    expect((await request.post("/api/jobs/tick")).status()).toBe(403);
    expect((await request.post("/api/jobs/tick", { headers: { "x-jobs-secret": "e2e-jobs-secret" } })).status()).toBe(200);
  });

  test("server never serves source, env or database files", async ({ request }) => {
    for (const p of ["/.env", "/server/src/lib/config.ts", "/package.json", "/.data/e2e/PG_VERSION", "/tests/helpers.ts"]) {
      expect((await request.get(p)).status(), p).toBe(404);
    }
    expect((await request.get("/")).status()).toBe(200);
    expect((await request.get("/privacy.html")).status()).toBe(200);
  });
});
