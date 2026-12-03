import type { Channel, DeliveryStatus } from "../channels/types.js";
import { config } from "../lib/config.js";
import { audit, type Actor, type Ctx } from "./core.js";

export interface Conversation {
  id: string; office_id: string; candidate_id: string; channel: Channel; conversation_id: string; language: string;
  ai_summary: string | null; mode: "ai" | "human_requested" | "human"; human_handoff: boolean; handoff_reason: string | null;
  taken_over_by: string | null; status: string; last_inbound_at: string | null; last_outbound_at: string | null;
  created_at: string; updated_at: string;
}
export interface Message {
  id: string; conversation_id: string; role: "candidate" | "ai" | "manager" | "system"; content: string;
  content_redacted: string | null; language: string | null; intent: string | null; knowledge_refs: any[];
  delivery_status: DeliveryStatus; delivery_error: string | null; author_user_id: string | null; created_at: string;
}

export async function getOrCreateConversation(ctx: Ctx, candidateId: string, channel: Channel, key: string, language = "vi"): Promise<Conversation> {
  const r = await ctx.db.query<Conversation>(
    `INSERT INTO conversations(office_id, candidate_id, channel, conversation_id, language)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (channel, conversation_id) DO UPDATE SET updated_at=conversations.updated_at
     RETURNING *`,
    [ctx.office.id, candidateId, channel, key, language]);
  return r.rows[0];
}

export async function getConversation(ctx: Ctx, id: string): Promise<Conversation | null> {
  return (await ctx.db.query<Conversation>(`SELECT * FROM conversations WHERE id=$1 AND office_id=$2`, [id, ctx.office.id])).rows[0] ?? null;
}

export async function addMessage(
  ctx: Ctx, conversationId: string,
  m: { role: Message["role"]; content: string; redacted?: string | null; language?: string | null; intent?: string | null;
       knowledgeRefs?: unknown[]; delivery?: DeliveryStatus; deliveryError?: string | null; authorUserId?: string | null },
): Promise<Message> {
  const r = await ctx.db.query<Message>(
    `INSERT INTO messages(conversation_id, role, content, content_redacted, language, intent, knowledge_refs, delivery_status, delivery_error, author_user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [conversationId, m.role, m.content.slice(0, 8000), m.redacted ?? null, m.language ?? null, m.intent ?? null,
     JSON.stringify(m.knowledgeRefs ?? []), m.delivery ?? "stored", m.deliveryError ?? null, m.authorUserId ?? null]);
  const col = m.role === "candidate" ? "last_inbound_at" : m.role === "system" ? null : "last_outbound_at";
  await ctx.db.query(`UPDATE conversations SET updated_at=now()${col ? `, ${col}=now()` : ""} WHERE id=$1`, [conversationId]);
  return r.rows[0];
}

export async function listMessages(ctx: Ctx, conversationId: string, opts: { after?: string; limit?: number } = {}) {
  const params: unknown[] = [conversationId];
  let where = "conversation_id=$1";
  if (opts.after) { params.push(opts.after); where += ` AND created_at > $2`; }
  params.push(opts.limit ?? 200);
  return (await ctx.db.query<Message>(
    `SELECT * FROM (SELECT * FROM messages WHERE ${where} ORDER BY created_at DESC LIMIT $${params.length}) t ORDER BY created_at ASC`, params)).rows;
}

/* ------------------------------------------------------------------ handoff modes */

/** MODE B — the candidate asked for a person: the AI stops immediately. */
export async function requestHuman(ctx: Ctx, conv: Conversation, reason: string, actor: Actor) {
  if (conv.mode !== "ai") return conv;
  const r = (await ctx.db.query<Conversation>(
    `UPDATE conversations SET mode='human_requested', handoff_reason=$2, updated_at=now() WHERE id=$1 RETURNING *`, [conv.id, reason.slice(0, 300)])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: conv.candidate_id, action: "handoff_requested", actor, details: { conversation_id: conv.id, reason } });
  return r;
}

/** MODE C — a manager takes over; the AI will not reply while mode = human. */
export async function takeOver(ctx: Ctx, conv: Conversation, userId: string) {
  const r = (await ctx.db.query<Conversation>(
    `UPDATE conversations SET mode='human', taken_over_by=$2, updated_at=now() WHERE id=$1 RETURNING *`, [conv.id, userId])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: conv.candidate_id, action: "manager_takeover", actor: `user:${userId}`, details: { conversation_id: conv.id } });
  return r;
}

/** Back to MODE A. */
export async function returnToAi(ctx: Ctx, conv: Conversation, userId: string) {
  const r = (await ctx.db.query<Conversation>(
    `UPDATE conversations SET mode='ai', taken_over_by=NULL, handoff_reason=NULL, updated_at=now() WHERE id=$1 RETURNING *`, [conv.id])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: conv.candidate_id, action: "returned_to_ai", actor: `user:${userId}`, details: { conversation_id: conv.id } });
  return r;
}

/* ------------------------------------------------------------------ consent */

export const CONSENT_TYPES = ["recruitment_processing", "ai_processing_cross_border", "talent_pool_retention"] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

export async function grantConsent(ctx: Ctx, candidateId: string, types: ConsentType[], channel: Channel) {
  for (const t of types) {
    await ctx.db.query(
      `INSERT INTO consent_records(candidate_id, consent_type, consent_text_version, source_channel) VALUES ($1,$2,$3,$4)`,
      [candidateId, t, config.consentTextVersion, channel]);
  }
  if (types.includes("recruitment_processing")) {
    await ctx.db.query(`UPDATE candidates SET consent_status='granted', consent_timestamp=now(), updated_at=now() WHERE id=$1`, [candidateId]);
  }
  await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "consent_granted", actor: "candidate", details: { types, version: config.consentTextVersion, channel } });
}

/** Withdrawal stops all AI processing for the candidate. Existing data is kept only until deletion/retention. */
export async function withdrawConsent(ctx: Ctx, candidateId: string, channel: Channel) {
  await ctx.db.query(`UPDATE consent_records SET withdrawal_timestamp=now() WHERE candidate_id=$1 AND withdrawal_timestamp IS NULL`, [candidateId]);
  await ctx.db.query(`UPDATE candidates SET consent_status='withdrawn', updated_at=now() WHERE id=$1`, [candidateId]);
  await ctx.db.query(`UPDATE conversations SET mode='human_requested', handoff_reason='consent_withdrawn' WHERE candidate_id=$1 AND mode='ai'`, [candidateId]);
  await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "consent_withdrawn", actor: "candidate", details: { channel } });
}

export async function activeConsents(ctx: Ctx, candidateId: string): Promise<ConsentType[]> {
  const r = await ctx.db.query<{ consent_type: ConsentType }>(
    `SELECT DISTINCT consent_type FROM consent_records WHERE candidate_id=$1 AND withdrawal_timestamp IS NULL`, [candidateId]);
  return r.rows.map((x) => x.consent_type);
}
