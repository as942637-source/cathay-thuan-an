import { Hono } from "hono";
import { z } from "zod";
import { HTTPException } from "hono/http-exception";
import { randomUUID } from "node:crypto";
import { config } from "../lib/config.js";
import { randomToken, sha256 } from "../lib/crypto.js";
import { clientIp, rateLimit } from "../lib/http.js";
import { detectLanguage, type Lang } from "../lib/lang.js";
import type { Ctx } from "../services/core.js";
import { findOrCreateByIdentity, deleteCandidate, exportCandidate, normaliseSource, resolveCampaign, getCandidate } from "../services/candidates.js";
import { addMessage, getOrCreateConversation, grantConsent, listMessages, withdrawConsent, type Conversation } from "../services/conversations.js";
import { availableSlots, requestInterview } from "../services/interviews.js";
import { emit } from "../services/automation.js";
import { notify } from "../services/notifications.js";
import { handleInbound } from "../agent/orchestrator.js";
import { tx } from "../agent/text.js";

/**
 * Public API used by the website chat widget. The visitor is identified by a random token kept in the
 * browser (localStorage). The server stores only sha256(token) — losing the token means starting over.
 */
export function publicRoutes(getCtx: () => Ctx) {
  const app = new Hono();

  const ip = (c: any) => clientIp(c);
  app.use("*", async (c, next) => {
    if (c.req.method !== "GET" && !rateLimit(`pub:${ip(c)}`, config.chatRateLimitPerMinute * 3)) throw new HTTPException(429, { message: "too many requests" });
    await next();
  });

  const tokenOf = (c: any, body?: any): string => {
    const t = (c.req.header("x-visitor-token") ?? body?.token ?? "") as string;
    if (!/^[A-Za-z0-9_-]{30,80}$/.test(t)) throw new HTTPException(401, { message: "missing visitor token" });
    return t;
  };
  const identity = (t: string) => sha256("visitor:" + t);

  async function lookup(ctx: Ctx, token: string) {
    const r = (await ctx.db.query<{ candidate_id: string }>(
      `SELECT candidate_id FROM channel_identities WHERE channel='website' AND external_user_id=$1`, [identity(token)])).rows[0];
    if (!r) return null;
    const candidate = await getCandidate(ctx.db, r.candidate_id);
    const conv = (await ctx.db.query<Conversation>(`SELECT * FROM conversations WHERE channel='website' AND conversation_id=$1`, [`web:${identity(token)}`])).rows[0] ?? null;
    return candidate ? { candidate, conv } : null;
  }

  const publicMessage = (m: any) => ({ id: m.id, role: m.role, content: m.content, created_at: m.created_at });

  async function state(ctx: Ctx, token: string) {
    const found = await lookup(ctx, token);
    if (!found) return { consent: "none", mode: "ai", messages: [] as any[], aiMode: config.aiMode };
    const msgs = found.conv ? await listMessages(ctx, found.conv.id, { limit: 100 }) : [];
    const pending = (await ctx.db.query(`SELECT to_char(interview_date,'YYYY-MM-DD') AS date, to_char(interview_time,'HH24:MI') AS time, status
      FROM interviews WHERE candidate_id=$1 AND status IN ('requested','confirmed','rescheduled') ORDER BY created_at DESC LIMIT 1`, [found.candidate.id])).rows[0] ?? null;
    return {
      consent: found.candidate.consent_status, mode: found.conv?.mode ?? "ai", aiMode: config.aiMode,
      language: found.candidate.preferred_language, interview: pending,
      messages: msgs.filter((m) => m.role !== "system").map(publicMessage),
    };
  }

  app.get("/config", (c) => c.json({
    aiMode: config.aiMode, consentVersion: config.consentTextVersion, privacyUrl: "/privacy.html", office: getCtx().office.name,
  }));

  /** New visitor token (no data stored until consent). */
  app.post("/session", async (c) => c.json({ token: randomToken(32) }));

  app.get("/state", async (c) => c.json(await state(getCtx(), tokenOf(c))));

  const consentBody = z.object({
    token: z.string(), lang: z.enum(["vi", "zh", "en"]).default("vi"), talentPool: z.boolean().default(false),
    source: z.string().max(40).optional(), campaign: z.string().max(80).optional(), landing: z.string().max(300).optional(), referrer: z.string().max(300).optional(),
  });

  /** Explicit consent (button in the widget). Creates the lead record and the welcome message. */
  app.post("/consent", async (c) => {
    const ctx = getCtx();
    const body = consentBody.parse(await c.req.json());
    const token = tokenOf(c, body);
    const { candidate, created } = await findOrCreateByIdentity(ctx, "website", identity(token), {
      source: body.source, campaignCode: body.campaign, landingPage: body.landing, referrer: body.referrer, language: body.lang,
    });
    const conv = await getOrCreateConversation(ctx, candidate.id, "website", `web:${identity(token)}`, body.lang);
    if (candidate.consent_status !== "granted") {
      const types: ("recruitment_processing" | "ai_processing_cross_border" | "talent_pool_retention")[] = ["recruitment_processing", "ai_processing_cross_border"];
      if (body.talentPool) types.push("talent_pool_retention");
      await grantConsent(ctx, candidate.id, types, "website");
      if (conv.mode === "human_requested" && conv.handoff_reason === "consent_withdrawn") await ctx.db.query(`UPDATE conversations SET mode='ai', handoff_reason=NULL WHERE id=$1`, [conv.id]);
      await emit(ctx, "candidate_engaged", candidate.id, { created });
      await addMessage(ctx, conv.id, { role: "ai", content: tx("welcome", body.lang), language: body.lang, intent: "ask:work_type" });
    }
    return c.json(await state(ctx, token));
  });

  /** A chat message. Returns the AI reply (or nothing while a manager handles the conversation). */
  app.post("/message", async (c) => {
    const ctx = getCtx();
    const body = z.object({ token: z.string(), text: z.string().min(1).max(2000) }).parse(await c.req.json());
    const token = tokenOf(c, body);
    if (!rateLimit(`chat:${identity(token)}`, config.chatRateLimitPerMinute)) throw new HTTPException(429, { message: "slow down" });
    const found = await lookup(ctx, token);
    if (!found || found.candidate.consent_status === "none") {
      return c.json({ error: "consent_required" }, 409);
    }
    const res = await handleInbound(ctx, {
      channel: "website", externalEventId: randomUUID(), externalUserId: identity(token), conversationKey: `web:${identity(token)}`,
      text: body.text, timestamp: new Date(),
    });
    if (res.deleted) return c.json({ deleted: true, messages: [{ role: "ai", content: res.replies[0]?.content }] });
    return c.json({ replies: res.replies.map(publicMessage), ...(await state(ctx, token)) });
  });

  /** Polling for manager replies while the widget is open. */
  app.get("/messages", async (c) => {
    const ctx = getCtx();
    const found = await lookup(ctx, tokenOf(c));
    if (!found?.conv) return c.json({ messages: [], mode: "ai" });
    const after = c.req.query("after");
    const msgs = await listMessages(ctx, found.conv.id, { after: after && !isNaN(Date.parse(after)) ? after : undefined, limit: 50 });
    return c.json({ messages: msgs.filter((m) => m.role !== "system").map(publicMessage), mode: found.conv.mode, consent: found.candidate.consent_status });
  });

  app.post("/withdraw", async (c) => {
    const ctx = getCtx();
    const body = await c.req.json().catch(() => ({}));
    const found = await lookup(ctx, tokenOf(c, body));
    if (!found) return c.json({ ok: true });
    await withdrawConsent(ctx, found.candidate.id, "website");
    await notify(ctx, "system", found.candidate.id, { event: "consent_withdrawn" });
    if (found.conv) await addMessage(ctx, found.conv.id, { role: "ai", content: tx("consentWithdrawn", found.candidate.preferred_language as Lang), intent: "consent_withdrawn" });
    return c.json({ ok: true, consent: "withdrawn" });
  });

  /** Right to erasure from the widget — immediate. */
  app.post("/delete", async (c) => {
    const ctx = getCtx();
    const body = await c.req.json().catch(() => ({}));
    const found = await lookup(ctx, tokenOf(c, body));
    if (found) await deleteCandidate(ctx, found.candidate.id, "candidate", "requested via website widget");
    return c.json({ ok: true, deleted: !!found });
  });

  /** Right of access — the visitor downloads what we hold about them. */
  app.get("/my-data", async (c) => {
    const ctx = getCtx();
    const found = await lookup(ctx, tokenOf(c));
    if (!found) return c.json({ data: null });
    const data = await exportCandidate(ctx, found.candidate.id);
    await ctx.db.query(`INSERT INTO activity_logs(office_id, candidate_id, action, actor, details) VALUES ($1,$2,'data_exported','candidate','{"via":"widget"}')`, [ctx.office.id, found.candidate.id]);
    return c.json({ data });
  });

  app.get("/slots", async (c) => c.json({ timezone: "Asia/Ho_Chi_Minh", slots: await availableSlots(getCtx(), c.req.query("from") || undefined, 30) }));

  /** Interview request from the widget's date picker (same rules as the AI tool: pending until confirmed). */
  app.post("/interview", async (c) => {
    const ctx = getCtx();
    const body = z.object({ token: z.string(), date: z.string(), time: z.string(), phone: z.string().max(30).optional() }).parse(await c.req.json());
    const found = await lookup(ctx, tokenOf(c, body));
    if (!found || found.candidate.consent_status !== "granted") return c.json({ error: "consent_required" }, 409);
    if (body.phone) {
      const { captureContacts } = await import("../services/candidates.js");
      const { extractContacts } = await import("../lib/pii.js");
      await captureContacts(ctx, found.candidate.id, extractContacts(body.phone));
    }
    const r = await requestInterview(ctx, found.candidate.id, body.date, body.time, "website", "candidate");
    if (!r.ok) return c.json(r, 409);
    await emit(ctx, "interview_requested", found.candidate.id, { date: body.date, time: body.time });
    const lang = (found.candidate.preferred_language ?? "vi") as Lang;
    const msg = { vi: `Đã gửi yêu cầu phỏng vấn ${body.time} ngày ${body.date}. Lịch này đang chờ Allen xác nhận.`,
                  zh: `已送出 ${body.date} ${body.time} 的面談申請，等待 Allen 確認。`,
                  en: `Interview request sent for ${body.date} at ${body.time}. It is waiting for Allen's confirmation.` }[lang];
    if (found.conv) await addMessage(ctx, found.conv.id, { role: "ai", content: msg, intent: "interview_requested" });
    return c.json({ ok: true, status: "requested", ...(await state(ctx, tokenOf(c, body))) });
  });

  /** Anonymous visit counter for the funnel (no personal data, no IP stored). */
  app.post("/visit", async (c) => {
    const ctx = getCtx();
    const b = z.object({ source: z.string().max(40).optional(), campaign: z.string().max(80).optional(), path: z.string().max(200).optional() })
      .parse(await c.req.json().catch(() => ({})));
    if (!rateLimit(`visit:${ip(c)}`, 30)) return c.json({ ok: true });
    await ctx.db.query(`INSERT INTO page_visits(office_id, source, campaign_id, path) VALUES ($1,$2,$3,$4)`,
      [ctx.office.id, normaliseSource(b.source ?? "website"), await resolveCampaign(ctx, b.campaign), b.path ?? "/"]);
    return c.json({ ok: true });
  });

  app.post("/detect-language", async (c) => {
    const b = await c.req.json().catch(() => ({}));
    return c.json({ lang: detectLanguage(String(b.text ?? "")) });
  });

  return app;
}
