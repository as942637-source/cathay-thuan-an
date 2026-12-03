import { test, expect } from "@playwright/test";
import { Admin, Visitor } from "./helpers";

test.describe("website chat — conversation flows (mock agent, real database)", () => {
  test("Vietnamese part-time flow: answer from approved KB, one question at a time, candidate record created", async ({ request }) => {
    const v = new Visitor(request);
    const s = await v.start({ lang: "vi", source: "facebook", campaign: "E2E-FB-01" });
    expect(s.consent).toBe("granted");
    expect(s.messages[0].content).toContain("trợ lý tuyển dụng AI");

    const r1 = await v.say("Mình muốn làm bán thời gian");
    expect(r1.reply).toMatch(/bán thời gian/i);
    expect(r1.reply).toContain("Theo tài liệu"); // grounded in an approved document
    expect((r1.reply.match(/\?/g) ?? []).length).toBeLessThanOrEqual(1); // one question per turn

    const r2 = await v.say("Mình tên Nguyễn Thị Test");
    expect(r2.reply).toMatch(/18 tuổi|tuổi/);

    const admin = await new Admin(request).login();
    const d = await admin.candidateByVisitor(v);
    expect(d.candidate.work_type).toBe("part_time");
    expect(d.candidate.full_name).toBe("Nguyễn Thị Test");
    expect(d.candidate.lead_source).toBe("facebook");
    expect(d.candidate.recruitment_stage).toBe("ai_engaged");
    expect(d.consents.map((c: any) => c.consent_type)).toEqual(expect.arrayContaining(["recruitment_processing", "ai_processing_cross_border"]));
    // the conversation is stored server-side, not only in the browser
    expect(d.messages.length).toBeGreaterThanOrEqual(5);
  });

  test("Vietnamese full-time flow captures work type", async ({ request }) => {
    const v = new Visitor(request);
    await v.start();
    const r = await v.say("Tôi đang tìm việc toàn thời gian");
    expect(r.reply).toMatch(/toàn thời gian/i);
    const d = await (await new Admin(request).login()).candidateByVisitor(v);
    expect(d.candidate.work_type).toBe("full_time");
  });

  test("Traditional Chinese conversation is answered in Chinese", async ({ request }) => {
    const v = new Visitor(request);
    const s = await v.start({ lang: "zh" });
    expect(s.messages[0].content).toContain("招募助理");
    const r = await v.say("我想了解兼職的工作");
    expect(r.reply).toMatch(/[一-鿿]/);
    expect(r.reply).not.toMatch(/Mình|bạn/);
  });

  test("language switches when the candidate writes in another language", async ({ request }) => {
    const v = new Visitor(request);
    await v.start({ lang: "vi" });
    const r = await v.say("你好，我想問正職的工作內容");
    expect(r.reply).toMatch(/[一-鿿]/);
  });

  test("duplicate detection: same phone from two visitors merges into one candidate", async ({ request }) => {
    const a = new Visitor(request), b = new Visitor(request);
    await a.start(); await b.start();
    await a.say("Số của mình là 0900 000 123");
    await b.say("Mình để lại số 0900000123 nhé");
    const admin = await new Admin(request).login();
    const list = (await admin.json("/candidates?q=0900000123")).candidates;
    expect(list.length).toBe(1);
  });

  test("phone and e-mail are redacted before reaching the AI and stored separately", async ({ request }) => {
    const v = new Visitor(request);
    await v.start();
    await v.say("email mình là test.candidate@example.com, sđt 0900 000 456");
    const d = await (await new Admin(request).login()).candidateByVisitor(v);
    expect(d.candidate.email).toBe("test.candidate@example.com");
    expect(d.candidate.phone).toContain("0900000456");
    const msg = d.messages.find((m: any) => m.role === "candidate" && m.content.includes("example.com"));
    expect(msg.content_redacted).toContain("[EMAIL]");
    expect(msg.content_redacted).toContain("[PHONE]");
    expect(msg.content_redacted).not.toContain("0900");
  });

  test("interview booking via chat creates a REQUEST, never a confirmed appointment", async ({ request }) => {
    const v = new Visitor(request);
    await v.start();
    const offer = await v.say("Mình muốn đặt lịch phỏng vấn");
    expect(offer.reply).toMatch(/1\)|1\./);
    const pick = await v.say("1");
    expect(pick.reply).toMatch(/xác nhận/);
    expect(pick.reply).not.toMatch(/đã xác nhận lịch|confirmed/i);
    const st = await v.state();
    expect(st.interview.status).toBe("requested");
    const admin = await new Admin(request).login();
    const d = await admin.candidateByVisitor(v);
    expect(d.interviews[0].status).toBe("requested");
    expect(d.candidate.recruitment_stage).toBe("interview_scheduled");
    const notes = (await admin.json("/notifications")).notifications;
    expect(notes.some((n: any) => n.type === "interview_request" && n.candidate_id === d.candidate.id)).toBeTruthy();
  });

  test("widget slot picker books a requested interview and the slot disappears", async ({ request }) => {
    const v = new Visitor(request);
    await v.start();
    const slots = (await (await v.get("/slots")).json()).slots;
    expect(slots.length).toBeGreaterThan(0);
    const s = slots[slots.length - 1];
    const r = await v.raw("/interview", { date: s.date, time: s.time, phone: "0900 000 789" });
    expect(r.status()).toBe(200);
    expect((await r.json()).interview.status).toBe("requested");
    const again = (await (await v.get("/slots")).json()).slots;
    expect(again.find((x: any) => x.date === s.date && x.time === s.time)).toBeUndefined();
    const other = new Visitor(request); await other.start();
    expect((await other.raw("/interview", { date: s.date, time: s.time })).status()).toBe(409);
  });

  test("knowledge-base retrieval only uses APPROVED documents", async ({ request }) => {
    const admin = await new Admin(request).login();
    const created = await admin.post("/knowledge", { title: "E2E draft secret policy", category: "faq", language: "vi", document_content: "Mã nội bộ ZZTOPSECRET42: thưởng đặc biệt cho người mới." });
    expect(created.status()).toBe(200);
    const doc = (await created.json()).document;
    expect(doc.approval_status).toBe("pending_review");

    const v = new Visitor(request); await v.start();
    const r = await v.say("ZZTOPSECRET42 là gì vậy?");
    expect(r.reply).not.toContain("thưởng đặc biệt");

    const search = await admin.json("/knowledge/search?q=ZZTOPSECRET42");
    expect(search.hits.length).toBe(0);
    expect((await admin.post(`/knowledge/${doc.id}/status`, { status: "approved" })).status()).toBe(200);
    expect((await admin.json("/knowledge/search?q=ZZTOPSECRET42")).hits.length).toBeGreaterThan(0);
    await admin.del(`/knowledge/${doc.id}`);
  });

  test("conflicting approved documents are withheld and flagged", async ({ request }) => {
    const admin = await new Admin(request).login();
    const mk = async (content: string) => (await (await admin.post("/knowledge", { title: "E2E conflict", category: "faq", topic_key: "e2e_conflict_topic", language: "vi", document_content: content })).json()).document;
    const a = await mk("Lịch đào tạo QQCONFLICT diễn ra thứ Hai.");
    const b = await mk("Lịch đào tạo QQCONFLICT diễn ra thứ Sáu.");
    await admin.post(`/knowledge/${a.id}/status`, { status: "approved" });
    await admin.post(`/knowledge/${b.id}/status`, { status: "approved" });
    const s = await admin.json("/knowledge/search?q=QQCONFLICT");
    expect(s.hits.length).toBe(0);
    expect(s.conflicts.length).toBeGreaterThan(0);
    await admin.del(`/knowledge/${a.id}`); await admin.del(`/knowledge/${b.id}`);
  });
});
