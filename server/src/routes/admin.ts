import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { config } from "../lib/config.js";
import { login, logout, requireAuth, requireRole, createUser } from "../auth/auth.js";
import { audit, ALL_STAGES, STAGES, SIDE_STAGES, getSetting, setSetting, type Ctx, type InterviewSettings, type Stage } from "../services/core.js";
import {
  MANAGER_FIELDS, deleteCandidate, exportCandidate, getCandidate, setStage, updateCandidate, findOrCreateByIdentity, mergeCandidates,
} from "../services/candidates.js";
import { getConversation, listMessages, returnToAi, takeOver, grantConsent, type Conversation } from "../services/conversations.js";
import { sendManagerMessage } from "../agent/orchestrator.js";
import { updateInterview, updateTraining, ensureTraining, requestInterview, availableSlots } from "../services/interviews.js";
import { createDoc, updateDoc, setDocStatus, deleteDoc, getDoc, findConflicts, searchKnowledge, KB_CATEGORIES } from "../services/knowledge.js";
import { RULES, runFollowUpRule } from "../services/automation.js";
import { overview, funnel, channelPerformance, campaignPerformance, dailySeries, insights, periodRange } from "../services/analytics.js";
import { channelStatuses, threadsPublisher } from "../channels/adapters.js";
import { notify } from "../services/notifications.js";
import { randomUUID } from "node:crypto";

export function adminRoutes(getCtx: () => Ctx) {
  const app = new Hono();
  const ctxOf = () => getCtx();
  const uid = (c: Context) => c.get("user").id;
  const isStaff = (c: Context) => c.get("user").role === "office_staff";

  /** Office staff only see candidates assigned to them (phase 2 role). */
  async function assertCandidateAccess(c: Context, candidateId: string) {
    const cand = await getCandidate(ctxOf().db, candidateId);
    if (!cand || cand.office_id !== ctxOf().office.id) throw new HTTPException(404, { message: "candidate not found" });
    if (isStaff(c) && cand.assigned_manager !== uid(c)) throw new HTTPException(403, { message: "not assigned to you" });
    return cand;
  }

  /* ------------------------------------------------------------ auth */
  app.post("/login", async (c) => {
    const b = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200) }).parse(await c.req.json());
    const r = await login(ctxOf(), c, b.email, b.password);
    return c.json({ user: r.user, csrf: r.csrf });
  });

  app.use("*", requireAuth(ctxOf));

  app.post("/logout", async (c) => { await logout(ctxOf(), c); return c.json({ ok: true }); });
  app.get("/me", (c) => c.json({ user: c.get("user"), csrf: c.get("csrf"), aiMode: config.aiMode, office: ctxOf().office }));
  app.patch("/me", async (c) => {
    const b = z.object({ ui_language: z.enum(["vi", "zh"]).optional(), zalo_user_id: z.string().max(80).nullable().optional() }).parse(await c.req.json());
    await ctxOf().db.query(`UPDATE admin_users SET ui_language=COALESCE($2,ui_language), zalo_user_id=CASE WHEN $3::boolean THEN $4 ELSE zalo_user_id END WHERE id=$1`,
      [uid(c), b.ui_language ?? null, b.zalo_user_id !== undefined, b.zalo_user_id ?? null]);
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ overview */
  app.get("/overview", async (c) => {
    const ctx = ctxOf();
    const kpi = await overview(ctx, isStaff(c) ? { userId: uid(c) } : {});
    const { start, end } = periodRange("month");
    const notifications = (await ctx.db.query(
      `SELECT n.*, c.candidate_code FROM notifications n LEFT JOIN candidates c ON c.id=n.candidate_id WHERE n.office_id=$1 ORDER BY n.created_at DESC LIMIT 12`, [ctx.office.id])).rows;
    return c.json({ kpi, funnel: isStaff(c) ? null : await funnel(ctx, start, end), series: await dailySeries(ctx, new Date(Date.now() - 14 * 86400_000), new Date()), notifications });
  });

  /* ------------------------------------------------------------ candidates */
  app.get("/candidates", async (c) => {
    const ctx = ctxOf();
    const q = c.req.query();
    const p: unknown[] = [ctx.office.id];
    const w = ["c.office_id=$1"];
    const add = (sql: string, v: unknown) => { p.push(v); w.push(sql.replace("?", `$${p.length}`)); };
    if (q.stage) add("c.recruitment_stage=?", q.stage);
    if (q.work_type) add("c.work_type=?", q.work_type);
    if (q.source) add("c.lead_source=?", q.source);
    if (q.campaign) add("c.campaign_id=?", q.campaign);
    if (q.q) add("(c.full_name ILIKE ? OR c.candidate_code ILIKE $" + (p.length + 1) + " OR c.phone_normalized LIKE $" + (p.length + 1) + ")", `%${q.q}%`);
    if (isStaff(c)) add("c.assigned_manager=?", uid(c));
    const rows = (await ctx.db.query(
      `SELECT c.id, c.candidate_code, c.full_name, c.phone, c.email, c.work_type, c.recruitment_stage, c.lead_source, c.interest_level,
              c.consent_status, c.license_status, c.preferred_language, c.last_activity_at, c.created_at, c.assigned_manager, c.location,
              rc.campaign_name, u.display_name AS assigned_name,
              (SELECT mode FROM conversations cv WHERE cv.candidate_id=c.id ORDER BY cv.updated_at DESC LIMIT 1) AS conversation_mode,
              (SELECT status FROM interviews i WHERE i.candidate_id=c.id ORDER BY i.created_at DESC LIMIT 1) AS interview_status
         FROM candidates c
         LEFT JOIN recruitment_campaigns rc ON rc.id=c.campaign_id
         LEFT JOIN admin_users u ON u.id=c.assigned_manager
        WHERE ${w.join(" AND ")}
        ORDER BY c.last_activity_at DESC LIMIT 500`, p)).rows;
    return c.json({ candidates: rows, stages: { main: STAGES, side: SIDE_STAGES } });
  });

  app.post("/candidates", async (c) => {
    // Manual entry (walk-in, referral, phone call). Consent must have been obtained and is recorded as such.
    const ctx = ctxOf();
    const b = z.object({
      full_name: z.string().min(1).max(120), phone: z.string().max(30).optional(), email: z.string().email().optional(),
      work_type: z.enum(["full_time", "part_time", "undecided"]).default("undecided"), lead_source: z.string().default("referral"),
      consent_obtained: z.literal(true), notes: z.string().max(1000).optional(),
    }).parse(await c.req.json());
    const { candidate } = await findOrCreateByIdentity(ctx, "website", `manual:${randomUUID()}`, { source: b.lead_source });
    await updateCandidate(ctx, candidate.id, { full_name: b.full_name, phone: b.phone, email: b.email, work_type: b.work_type, main_needs: b.notes, assigned_manager: uid(c) },
      `user:${uid(c)}`, MANAGER_FIELDS);
    await grantConsent(ctx, candidate.id, ["recruitment_processing"], "website");
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: candidate.id, action: "candidate_created_manually", actor: `user:${uid(c)}`, details: { consent: "obtained offline by manager" } });
    return c.json({ candidate: await getCandidate(ctx.db, candidate.id) });
  });

  app.get("/candidates/:id", async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("id"));
    const id = cand.id;
    const q = (sql: string) => ctx.db.query(sql, [id]).then((r) => r.rows);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: id, action: "candidate_viewed", actor: `user:${uid(c)}`, details: {} });
    return c.json({
      candidate: cand,
      campaign: cand.campaign_id ? (await ctx.db.query(`SELECT campaign_name, campaign_code, channel FROM recruitment_campaigns WHERE id=$1`, [cand.campaign_id])).rows[0] : null,
      channels: await q(`SELECT channel, created_at FROM channel_identities WHERE candidate_id=$1`),
      conversations: await q(`SELECT id, channel, mode, language, ai_summary, handoff_reason, last_inbound_at, updated_at FROM conversations WHERE candidate_id=$1 ORDER BY updated_at DESC`),
      interviews: await q(`SELECT *, to_char(interview_date,'YYYY-MM-DD') AS interview_date, to_char(interview_time,'HH24:MI') AS interview_time FROM interviews WHERE candidate_id=$1 ORDER BY created_at DESC`),
      training: (await q(`SELECT *, to_char(exam_date,'YYYY-MM-DD') AS exam_date FROM training_progress WHERE candidate_id=$1`))[0] ?? null,
      tasks: await q(`SELECT * FROM tasks WHERE candidate_id=$1 ORDER BY created_at DESC`),
      consents: await q(`SELECT consent_type, consent_text_version, consent_timestamp, withdrawal_timestamp, source_channel FROM consent_records WHERE candidate_id=$1 ORDER BY consent_timestamp`),
      activity: await q(`SELECT a.action, a.actor, a.details, a.created_at, u.display_name AS actor_name FROM activity_logs a
                          LEFT JOIN admin_users u ON a.actor = 'user:' || u.id::text WHERE a.candidate_id=$1 ORDER BY a.created_at DESC LIMIT 200`),
    });
  });

  app.patch("/candidates/:id", async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("id"));
    const body = await c.req.json();
    const allowed = isStaff(c) ? MANAGER_FIELDS.filter((f) => f !== "assigned_manager") : MANAGER_FIELDS;
    const updated = await updateCandidate(ctx, cand.id, body, `user:${uid(c)}`, allowed);
    return c.json({ candidate: updated });
  });

  app.post("/candidates/:id/stage", async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("id"));
    const b = z.object({ stage: z.enum(ALL_STAGES as [Stage, ...Stage[]]), note: z.string().max(500).optional() }).parse(await c.req.json());
    const updated = await setStage(ctx, cand.id, b.stage, `user:${uid(c)}`, b.note);
    if (b.stage === "exam_preparation") await ensureTraining(ctx, cand.id, `user:${uid(c)}`);
    return c.json({ candidate: updated });
  });

  app.post("/candidates/:id/merge", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const b = z.object({ duplicate_id: z.string().uuid() }).parse(await c.req.json());
    await assertCandidateAccess(c, b.duplicate_id);
    return c.json({ candidate: await mergeCandidates(ctx, c.req.param("id"), b.duplicate_id, `user:${uid(c)}`) });
  });

  app.delete("/candidates/:id", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("id"));
    const reason = c.req.query("reason") || "deleted by manager";
    await deleteCandidate(ctx, cand.id, `user:${uid(c)}`, reason);
    return c.json({ ok: true });
  });

  app.get("/candidates/:id/export", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("id"));
    const data = await exportCandidate(ctx, cand.id);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: cand.id, action: "candidate_exported", actor: `user:${uid(c)}`, details: {} });
    c.header("Content-Disposition", `attachment; filename="${cand.candidate_code}.json"`);
    return c.json(data);
  });

  /* ------------------------------------------------------------ conversations */
  app.get("/conversations", async (c) => {
    const ctx = ctxOf();
    const p: unknown[] = [ctx.office.id];
    let w = "cv.office_id=$1";
    if (c.req.query("mode")) { p.push(c.req.query("mode")); w += ` AND cv.mode=$${p.length}`; }
    if (c.req.query("channel")) { p.push(c.req.query("channel")); w += ` AND cv.channel=$${p.length}`; }
    if (isStaff(c)) { p.push(uid(c)); w += ` AND c.assigned_manager=$${p.length}`; }
    const rows = (await ctx.db.query(
      `SELECT cv.id, cv.channel, cv.mode, cv.language, cv.updated_at, cv.handoff_reason, cv.ai_summary,
              c.id AS candidate_id, c.candidate_code, c.full_name, c.work_type, c.recruitment_stage,
              (SELECT content FROM messages m WHERE m.conversation_id=cv.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
              (SELECT count(*)::int FROM messages m WHERE m.conversation_id=cv.id) AS message_count
         FROM conversations cv JOIN candidates c ON c.id=cv.candidate_id
        WHERE ${w} ORDER BY (cv.mode='human_requested') DESC, cv.updated_at DESC LIMIT 300`, p)).rows;
    return c.json({ conversations: rows });
  });

  app.get("/conversations/:id", async (c) => {
    const ctx = ctxOf();
    const conv = await getConversation(ctx, c.req.param("id"));
    if (!conv) throw new HTTPException(404, { message: "not found" });
    const cand = await assertCandidateAccess(c, conv.candidate_id);
    const messages = await listMessages(ctx, conv.id, { after: c.req.query("after") || undefined, limit: 500 });
    return c.json({ conversation: conv, candidate: { id: cand.id, candidate_code: cand.candidate_code, full_name: cand.full_name, consent_status: cand.consent_status, preferred_language: cand.preferred_language }, messages });
  });

  app.post("/conversations/:id/takeover", async (c) => {
    const ctx = ctxOf();
    const conv = await getConversation(ctx, c.req.param("id"));
    if (!conv) throw new HTTPException(404, { message: "not found" });
    await assertCandidateAccess(c, conv.candidate_id);
    return c.json({ conversation: await takeOver(ctx, conv, uid(c)) });
  });

  app.post("/conversations/:id/return-to-ai", async (c) => {
    const ctx = ctxOf();
    const conv = await getConversation(ctx, c.req.param("id"));
    if (!conv) throw new HTTPException(404, { message: "not found" });
    const cand = await assertCandidateAccess(c, conv.candidate_id);
    if (cand.consent_status !== "granted") throw new HTTPException(409, { message: "candidate has not given (or withdrew) consent — the AI cannot resume" });
    return c.json({ conversation: await returnToAi(ctx, conv, uid(c)) });
  });

  app.post("/conversations/:id/messages", async (c) => {
    const ctx = ctxOf();
    const conv = await getConversation(ctx, c.req.param("id"));
    if (!conv) throw new HTTPException(404, { message: "not found" });
    await assertCandidateAccess(c, conv.candidate_id);
    const b = z.object({ text: z.string().min(1).max(2000) }).parse(await c.req.json());
    return c.json({ message: await sendManagerMessage(ctx, conv, uid(c), b.text) });
  });

  /* ------------------------------------------------------------ interviews */
  app.get("/interviews", async (c) => {
    const ctx = ctxOf();
    const p: unknown[] = [ctx.office.id];
    let w = "c.office_id=$1";
    if (c.req.query("status")) { p.push(c.req.query("status")); w += ` AND i.status=$${p.length}`; }
    if (isStaff(c)) { p.push(uid(c)); w += ` AND c.assigned_manager=$${p.length}`; }
    const rows = (await ctx.db.query(
      `SELECT i.id, i.candidate_id, to_char(i.interview_date,'YYYY-MM-DD') AS interview_date, to_char(i.interview_time,'HH24:MI') AS interview_time,
              i.status, i.location, i.notes, i.requested_via, i.created_at, c.candidate_code, c.full_name, c.phone, c.work_type, u.display_name AS interviewer_name
         FROM interviews i JOIN candidates c ON c.id=i.candidate_id LEFT JOIN admin_users u ON u.id=i.interviewer
        WHERE ${w} ORDER BY i.interview_date, i.interview_time`, p)).rows;
    return c.json({ interviews: rows, slots: await availableSlots(ctx, undefined, 40) });
  });

  app.post("/interviews", async (c) => {
    const ctx = ctxOf();
    const b = z.object({ candidate_id: z.string().uuid(), date: z.string(), time: z.string() }).parse(await c.req.json());
    await assertCandidateAccess(c, b.candidate_id);
    const r = await requestInterview(ctx, b.candidate_id, b.date, b.time, "dashboard", `user:${uid(c)}`);
    if (!r.ok) return c.json(r, 409);
    return c.json(await updateInterview(ctx, r.interviewId, { status: "confirmed", interviewer: uid(c) }, uid(c)));
  });

  app.patch("/interviews/:id", async (c) => {
    const ctx = ctxOf();
    const b = z.object({
      status: z.enum(["requested", "confirmed", "rescheduled", "cancelled", "completed", "no_show"]).optional(),
      interview_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), interview_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      notes: z.string().max(2000).optional(), location: z.string().max(300).optional(), notify_candidate: z.boolean().optional(),
    }).parse(await c.req.json());
    const row = (await ctx.db.query(`SELECT candidate_id FROM interviews WHERE id=$1`, [c.req.param("id")])).rows[0];
    if (!row) throw new HTTPException(404, { message: "not found" });
    const cand = await assertCandidateAccess(c, row.candidate_id);
    const updated = await updateInterview(ctx, c.req.param("id"), { ...b, interviewer: b.status === "confirmed" ? uid(c) : undefined }, uid(c));
    // Tell the candidate through their channel (allowed: it answers their own request; platform windows still apply).
    let delivery: unknown = null;
    if (b.notify_candidate && b.status && ["confirmed", "rescheduled", "cancelled"].includes(b.status)) {
      const conv = (await ctx.db.query<Conversation>(`SELECT * FROM conversations WHERE candidate_id=$1 ORDER BY updated_at DESC LIMIT 1`, [cand.id])).rows[0];
      if (conv) {
        const d = updated.interview_date instanceof Date ? updated.interview_date.toISOString().slice(0, 10) : String(updated.interview_date).slice(0, 10);
        const t = String(updated.interview_time).slice(0, 5);
        const lang = cand.preferred_language;
        const text = {
          confirmed: { vi: `Lịch phỏng vấn của bạn đã được XÁC NHẬN: ${t} ngày ${d}. Địa điểm: ${updated.location ?? "Allen sẽ gửi"}.`, zh: `你的面談已確認：${d} ${t}。地點：${updated.location ?? "Allen 會再提供"}。`, en: `Your interview is CONFIRMED: ${d} at ${t}. Location: ${updated.location ?? "Allen will send it"}.` },
          rescheduled: { vi: `Lịch phỏng vấn được đổi sang ${t} ngày ${d}. Nếu không phù hợp, bạn trả lời tin nhắn này nhé.`, zh: `面談時間改為 ${d} ${t}。若不方便，請回覆此訊息。`, en: `Your interview was moved to ${d} at ${t}. Reply here if that doesn't suit you.` },
          cancelled: { vi: `Lịch phỏng vấn ${t} ngày ${d} đã được hủy. Allen sẽ liên hệ để sắp xếp lại nếu cần.`, zh: `${d} ${t} 的面談已取消，如有需要 Allen 會再與你聯絡。`, en: `The interview on ${d} at ${t} was cancelled. Allen will contact you to rearrange if needed.` },
        }[b.status as "confirmed" | "rescheduled" | "cancelled"][lang as "vi" | "zh" | "en"];
        const m = await sendManagerMessage(ctx, conv, uid(c), text);
        // Sending a notice should not silence the AI for the rest of the conversation.
        if (conv.mode === "ai") await ctx.db.query(`UPDATE conversations SET mode='ai', taken_over_by=NULL WHERE id=$1`, [conv.id]);
        delivery = { status: m.delivery_status, error: m.delivery_error };
      }
    }
    return c.json({ interview: updated, delivery });
  });

  /* ------------------------------------------------------------ training */
  app.get("/training", async (c) => {
    const ctx = ctxOf();
    const p: unknown[] = [ctx.office.id];
    let w = "c.office_id=$1";
    if (isStaff(c)) { p.push(uid(c)); w += ` AND c.assigned_manager=$2`; }
    const rows = (await ctx.db.query(
      `SELECT t.*, to_char(t.exam_date,'YYYY-MM-DD') AS exam_date, c.candidate_code, c.full_name, c.work_type, c.recruitment_stage, c.license_status
         FROM training_progress t JOIN candidates c ON c.id=t.candidate_id WHERE ${w} ORDER BY t.updated_at DESC`, p)).rows;
    return c.json({ training: rows });
  });

  app.patch("/training/:candidateId", async (c) => {
    const ctx = ctxOf();
    const cand = await assertCandidateAccess(c, c.req.param("candidateId"));
    const b = z.object({
      training_stage: z.enum(["not_started", "orientation", "course_in_progress", "course_completed", "exam_registered", "exam_taken", "licensed", "onboarded"]).optional(),
      exam_status: z.enum(["not_registered", "registered", "passed", "failed", "retake"]).optional(),
      exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional(),
      certificate_status: z.enum(["none", "pending", "issued"]).optional(),
      training_notes: z.string().max(2000).optional(),
    }).parse(await c.req.json());
    return c.json({ training: await updateTraining(ctx, cand.id, b, uid(c)) });
  });

  /* ------------------------------------------------------------ campaigns (super admin) */
  const campaignBody = z.object({
    campaign_code: z.string().regex(/^[a-z0-9][a-z0-9-_]{1,60}$/), campaign_name: z.string().min(1).max(200),
    channel: z.enum(["website", "zalo", "facebook", "tiktok", "threads", "qr_code", "paid_ads", "referral"]),
    campaign_type: z.enum(["organic", "paid_ads", "qr_code", "referral", "event"]).default("organic"),
    start_date: z.string().nullable().optional(), end_date: z.string().nullable().optional(),
    status: z.enum(["draft", "active", "paused", "ended"]).default("active"), budget_vnd: z.number().int().min(0).default(0), landing_path: z.string().max(200).nullable().optional(),
  });
  app.get("/campaigns", async (c) => {
    const ctx = ctxOf();
    const { start, end } = periodRange("month", c.req.query("from"), c.req.query("to"));
    return c.json({ campaigns: await campaignPerformance(ctx, new Date(0), end), period: { start, end }, base_url: config.publicBaseUrl });
  });
  app.post("/campaigns", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const b = campaignBody.parse(await c.req.json());
    const r = (await ctx.db.query(
      `INSERT INTO recruitment_campaigns(office_id, campaign_code, campaign_name, channel, campaign_type, start_date, end_date, status, budget_vnd, landing_path)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [ctx.office.id, b.campaign_code, b.campaign_name, b.channel, b.campaign_type, b.start_date || null, b.end_date || null, b.status, b.budget_vnd, b.landing_path ?? null])).rows[0];
    await audit(ctx.db, { officeId: ctx.office.id, action: "campaign_created", actor: `user:${uid(c)}`, details: { campaign_code: b.campaign_code } });
    return c.json({ campaign: r });
  });
  app.patch("/campaigns/:id", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const b = campaignBody.partial().parse(await c.req.json());
    const sets: string[] = [], vals: unknown[] = [];
    for (const [k, v] of Object.entries(b)) { vals.push(v === "" ? null : v); sets.push(`${k}=$${vals.length}`); }
    if (!sets.length) return c.json({ ok: true });
    vals.push(c.req.param("id"), ctx.office.id);
    const r = (await ctx.db.query(`UPDATE recruitment_campaigns SET ${sets.join(", ")} WHERE id=$${vals.length - 1} AND office_id=$${vals.length} RETURNING *`, vals)).rows[0];
    await audit(ctx.db, { officeId: ctx.office.id, action: "campaign_updated", actor: `user:${uid(c)}`, details: b });
    return c.json({ campaign: r });
  });

  /* ------------------------------------------------------------ knowledge (super admin) */
  const kb = new Hono();
  kb.use("*", requireRole("super_admin"));
  const docBody = z.object({
    title: z.string().min(1).max(200), category: z.enum(KB_CATEGORIES), topic_key: z.string().max(80).nullable().optional(),
    language: z.enum(["vi", "zh", "en", "all"]), document_content: z.string().min(1).max(60_000), source: z.string().max(500).nullable().optional(),
  });
  kb.get("/", async (c) => {
    const ctx = ctxOf();
    const docs = (await ctx.db.query(`SELECT d.*, u.display_name AS approved_by_name FROM knowledge_documents d LEFT JOIN admin_users u ON u.id=d.approved_by
      WHERE d.office_id=$1 ORDER BY d.category, d.title`, [ctx.office.id])).rows;
    return c.json({ documents: docs, conflicts: await findConflicts(ctx), categories: KB_CATEGORIES });
  });
  kb.post("/", async (c) => {
    const b = docBody.parse(await c.req.json());
    // New documents always start as drafts/pending review — only an explicit approval makes them usable by the AI.
    return c.json({ document: await createDoc(ctxOf(), { ...b, approval_status: "pending_review" }, `user:${uid(c)}`, uid(c)) });
  });
  kb.get("/search", async (c) => c.json(await searchKnowledge(ctxOf(), c.req.query("q") ?? "", { language: c.req.query("lang") })));
  kb.get("/:id", async (c) => {
    const ctx = ctxOf();
    const doc = await getDoc(ctx, c.req.param("id"));
    if (!doc) throw new HTTPException(404, { message: "not found" });
    const versions = (await ctx.db.query(`SELECT v.version, v.title, v.approval_status, v.created_at, u.display_name AS changed_by_name, v.document_content
      FROM knowledge_document_versions v LEFT JOIN admin_users u ON u.id=v.changed_by WHERE v.document_id=$1 ORDER BY v.version DESC`, [doc.id])).rows;
    return c.json({ document: doc, versions });
  });
  kb.patch("/:id", async (c) => c.json({ document: await updateDoc(ctxOf(), c.req.param("id"), docBody.partial().parse(await c.req.json()), uid(c)) }));
  kb.post("/:id/status", async (c) => {
    const b = z.object({ status: z.enum(["draft", "pending_review", "approved", "archived"]) }).parse(await c.req.json());
    const ctx = ctxOf();
    const doc = await setDocStatus(ctx, c.req.param("id"), b.status, uid(c));
    const conflicts = await findConflicts(ctx);
    if (b.status === "approved" && conflicts.some((x) => x.topic_key === doc.topic_key)) {
      await notify(ctx, "knowledge_conflict", null, { topic_key: doc.topic_key, title: doc.title });
    }
    return c.json({ document: doc, conflicts });
  });
  kb.delete("/:id", async (c) => c.json({ ok: await deleteDoc(ctxOf(), c.req.param("id"), uid(c)) }));
  app.route("/knowledge", kb);

  /* ------------------------------------------------------------ automation (super admin) */
  app.get("/automation", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const rules = (await ctx.db.query(`SELECT * FROM automation_rules WHERE office_id=$1 ORDER BY rule_key`, [ctx.office.id])).rows;
    const runs = (await ctx.db.query(`SELECT r.*, c.candidate_code FROM automation_runs r LEFT JOIN candidates c ON c.id=r.candidate_id WHERE r.office_id=$1 ORDER BY r.created_at DESC LIMIT 100`, [ctx.office.id])).rows;
    return c.json({ rules: rules.map((r: any) => ({ ...r, def: RULES.find((d) => d.key === r.rule_key) })), runs });
  });
  app.patch("/automation/:key", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const b = z.object({ enabled: z.boolean().optional(), config: z.record(z.string(), z.unknown()).optional() }).parse(await c.req.json());
    const r = (await ctx.db.query(`UPDATE automation_rules SET enabled=COALESCE($3,enabled), config=COALESCE($4,config), updated_by=$5, updated_at=now()
      WHERE office_id=$1 AND rule_key=$2 RETURNING *`, [ctx.office.id, c.req.param("key"), b.enabled ?? null, b.config ? JSON.stringify(b.config) : null, uid(c)])).rows[0];
    if (!r) throw new HTTPException(404, { message: "unknown rule" });
    await audit(ctx.db, { officeId: ctx.office.id, action: "automation_rule_updated", actor: `user:${uid(c)}`, details: { rule: c.req.param("key"), ...b } });
    return c.json({ rule: r });
  });
  app.post("/automation/run-follow-up", requireRole("super_admin"), async (c) => c.json({ created: await runFollowUpRule(ctxOf()) }));

  /* ------------------------------------------------------------ tasks & notifications */
  app.get("/tasks", async (c) => {
    const ctx = ctxOf();
    const rows = (await ctx.db.query(`SELECT t.*, c.candidate_code, c.full_name FROM tasks t LEFT JOIN candidates c ON c.id=t.candidate_id
      WHERE t.office_id=$1 ${isStaff(c) ? "AND t.assigned_to=$2" : ""} ORDER BY (t.status='pending_review') DESC, t.created_at DESC LIMIT 200`,
      isStaff(c) ? [ctx.office.id, uid(c)] : [ctx.office.id])).rows;
    return c.json({ tasks: rows });
  });
  app.patch("/tasks/:id", async (c) => {
    const ctx = ctxOf();
    const b = z.object({ status: z.enum(["pending_review", "approved", "done", "dismissed"]) }).parse(await c.req.json());
    const r = (await ctx.db.query(`UPDATE tasks SET status=$3, updated_at=now() WHERE id=$1 AND office_id=$2 RETURNING *`, [c.req.param("id"), ctx.office.id, b.status])).rows[0];
    if (r) await audit(ctx.db, { officeId: ctx.office.id, candidateId: r.candidate_id, action: "task_updated", actor: `user:${uid(c)}`, details: { status: b.status } });
    return c.json({ task: r });
  });
  app.get("/notifications", async (c) => {
    const ctx = ctxOf();
    const rows = (await ctx.db.query(`SELECT n.*, c.candidate_code FROM notifications n LEFT JOIN candidates c ON c.id=n.candidate_id WHERE n.office_id=$1 ORDER BY n.created_at DESC LIMIT 100`, [ctx.office.id])).rows;
    return c.json({ notifications: rows });
  });
  app.post("/notifications/read", async (c) => {
    const ctx = ctxOf();
    await ctx.db.query(`UPDATE notifications SET read_at=now() WHERE office_id=$1 AND read_at IS NULL`, [ctx.office.id]);
    return c.json({ ok: true });
  });

  /* ------------------------------------------------------------ analytics */
  app.get("/analytics", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const period = (c.req.query("period") as "day" | "week" | "month") || "month";
    const { start, end } = periodRange(period, c.req.query("from"), c.req.query("to"));
    return c.json({
      period, start, end,
      funnel: await funnel(ctx, start, end),
      channels: await channelPerformance(ctx, start, end),
      campaigns: await campaignPerformance(ctx, start, end),
      series: await dailySeries(ctx, start, end),
    });
  });
  app.get("/insights", requireRole("super_admin"), async (c) => {
    const { start, end } = periodRange((c.req.query("period") as any) || "month");
    return c.json(await insights(ctxOf(), start, end));
  });
  app.get("/reports/:file", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const period = c.req.param("file").replace(/\.csv$/, "") as "day" | "week" | "month";
    if (!["day", "week", "month"].includes(period)) throw new HTTPException(400, { message: "period must be day|week|month" });
    const { start, end } = periodRange(period);
    const f = await funnel(ctx, start, end);
    const ch = await channelPerformance(ctx, start, end);
    const lines = [`report,${period}`, `from,${start.toISOString()}`, `to,${end.toISOString()}`, "", "funnel_step,value",
      ...f.steps.map((s) => `${s.key},${s.value}`), "", "rate,percent", ...Object.entries(f.rates).map(([k, v]) => `${k},${v ?? ""}`), "",
      "source,leads,qualified_conversations,interviews,joined,visits", ...ch.map((r: any) => `${r.source},${r.leads},${r.qualified_conversations},${r.interviews},${r.joined},${r.visits}`)];
    await audit(ctx.db, { officeId: ctx.office.id, action: "report_downloaded", actor: `user:${uid(c)}`, details: { period } });
    c.header("Content-Type", "text/csv; charset=utf-8");
    c.header("Content-Disposition", `attachment; filename="cathay-career-${period}-report.csv"`);
    return c.body(lines.join("\n"));
  });

  /* ------------------------------------------------------------ content (Threads) */
  app.get("/content", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    return c.json({ posts: (await ctx.db.query(`SELECT * FROM content_posts WHERE office_id=$1 ORDER BY created_at DESC LIMIT 100`, [ctx.office.id])).rows, threads: threadsPublisher.status() });
  });
  app.post("/content", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const b = z.object({ text: z.string().min(1).max(500), campaign_id: z.string().uuid().nullable().optional(), publish: z.boolean().default(false) }).parse(await c.req.json());
    let status = "draft", externalId: string | null = null, error: string | null = null;
    if (b.publish) {
      const r = await threadsPublisher.publish(b.text);
      status = r.status === "sent" ? "published" : r.status === "mock" ? "mock" : "failed";
      externalId = r.externalId ?? null; error = r.error ?? null;
    }
    const row = (await ctx.db.query(`INSERT INTO content_posts(office_id, channel, text, campaign_id, status, external_id, error, published_at, created_by)
      VALUES ($1,'threads',$2,$3,$4,$5,$6, CASE WHEN $4='published' THEN now() END, $7) RETURNING *`,
      [ctx.office.id, b.text, b.campaign_id ?? null, status, externalId, error, uid(c)])).rows[0];
    await audit(ctx.db, { officeId: ctx.office.id, action: "content_post", actor: `user:${uid(c)}`, details: { status } });
    return c.json({ post: row });
  });

  /* ------------------------------------------------------------ settings & users (super admin) */
  app.get("/settings", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const users = (await ctx.db.query(`SELECT id, email, display_name, role, active, ui_language, zalo_user_id, last_login_at, created_at FROM admin_users WHERE office_id=$1 ORDER BY created_at`, [ctx.office.id])).rows;
    return c.json({
      office: ctx.office,
      ai: { mode: config.aiMode, model: config.aiMode === "claude" ? config.anthropicModel : null, effort: config.anthropicEffort, key_configured: !!config.anthropicApiKey },
      database: { driver: ctx.db.driver },
      channels: channelStatuses(),
      interview: await getSetting<InterviewSettings>(ctx, "interview"),
      privacy: { retention_days: config.retentionDays, consent_text_version: config.consentTextVersion },
      users,
    });
  });
  app.put("/settings/interview", requireRole("super_admin"), async (c) => {
    const b = z.object({
      weekdays: z.array(z.number().int().min(1).max(7)).min(1), times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(20),
      daysAhead: z.number().int().min(1).max(90), location: z.object({ vi: z.string(), zh: z.string(), en: z.string() }),
    }).parse(await c.req.json());
    await setSetting(ctxOf(), "interview", b);
    await audit(ctxOf().db, { officeId: ctxOf().office.id, action: "settings_updated", actor: `user:${uid(c)}`, details: { key: "interview" } });
    return c.json({ ok: true });
  });
  app.post("/users", requireRole("super_admin"), async (c) => {
    const b = z.object({ email: z.string().email(), display_name: z.string().min(1).max(120), password: z.string().min(10).max(200), role: z.enum(["super_admin", "office_staff"]) }).parse(await c.req.json());
    const u = await createUser(ctxOf(), b);
    await audit(ctxOf().db, { officeId: ctxOf().office.id, action: "user_created", actor: `user:${uid(c)}`, details: { email: b.email, role: b.role } });
    return c.json({ user: u });
  });
  app.patch("/users/:id", requireRole("super_admin"), async (c) => {
    const b = z.object({ active: z.boolean().optional(), role: z.enum(["super_admin", "office_staff"]).optional() }).parse(await c.req.json());
    if (c.req.param("id") === uid(c) && (b.active === false || b.role === "office_staff")) throw new HTTPException(400, { message: "you cannot demote or deactivate yourself" });
    const ctx = ctxOf();
    await ctx.db.query(`UPDATE admin_users SET active=COALESCE($3,active), role=COALESCE($4,role) WHERE id=$1 AND office_id=$2`, [c.req.param("id"), ctx.office.id, b.active ?? null, b.role ?? null]);
    if (b.active === false) await ctx.db.query(`DELETE FROM admin_sessions WHERE user_id=$1`, [c.req.param("id")]);
    await audit(ctx.db, { officeId: ctx.office.id, action: "user_updated", actor: `user:${uid(c)}`, details: { user_id: c.req.param("id"), ...b } });
    return c.json({ ok: true });
  });
  app.get("/audit", requireRole("super_admin"), async (c) => {
    const ctx = ctxOf();
    const rows = (await ctx.db.query(`SELECT a.*, u.display_name AS actor_name, c.candidate_code FROM activity_logs a
      LEFT JOIN admin_users u ON a.actor='user:' || u.id::text LEFT JOIN candidates c ON c.id=a.candidate_id
      WHERE a.office_id=$1 ORDER BY a.created_at DESC LIMIT 300`, [ctx.office.id])).rows;
    return c.json({ logs: rows });
  });

  return app;
}
