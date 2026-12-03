import { config } from "../lib/config.js";
import { detectLanguage, type Lang } from "../lib/lang.js";
import { extractContacts, redact } from "../lib/pii.js";
import { adapters } from "../channels/adapters.js";
import type { InboundMessage } from "../channels/types.js";
import { audit, type Ctx } from "../services/core.js";
import { captureContacts, deleteCandidate, findOrCreateByIdentity, getCandidate, setStage, touch, type Candidate } from "../services/candidates.js";
import {
  addMessage, getOrCreateConversation, grantConsent, listMessages, requestHuman, withdrawConsent,
  type Conversation, type Message,
} from "../services/conversations.js";
import { notify } from "../services/notifications.js";
import { emit } from "../services/automation.js";
import { vnToday } from "../services/interviews.js";
import { detectCommand, violatesPromisePolicy, wantsHuman } from "./safety.js";
import { tx } from "./text.js";
import { flushEvents, newEffects, type ToolEnv } from "./tools.js";
import { runMockAgent } from "./mock.js";
import { runClaudeAgent, isAnthropicError } from "./claude.js";

export interface InboundResult {
  duplicate?: boolean;
  deleted?: boolean;
  candidate?: Candidate;
  conversation?: Conversation;
  replies: Message[];
}

export const aiMode = () => config.aiMode;

/**
 * THE single entry point for every candidate message, whatever the channel.
 * Order matters: dedupe → identity → commands (delete/withdraw/consent) → consent gate → human request → agent.
 */
export async function handleInbound(ctx: Ctx, msg: InboundMessage): Promise<InboundResult> {
  // 1. Idempotency: platforms retry webhooks.
  const fresh = await ctx.db.query(`INSERT INTO channel_events(channel, external_event_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING id`,
    [msg.channel, msg.externalEventId]);
  if (!fresh.rows[0]) return { duplicate: true, replies: [] };

  // 2. A manager writing to the OA (keeps the Zalo notification window open) is not a candidate.
  if (msg.channel === "zalo") {
    const mgr = (await ctx.db.query(`SELECT id FROM admin_users WHERE office_id=$1 AND zalo_user_id=$2`, [ctx.office.id, msg.externalUserId])).rows[0];
    if (mgr) {
      await ctx.db.query(`INSERT INTO office_settings(office_id, key, value) VALUES ($1,$2,$3) ON CONFLICT (office_id,key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
        [ctx.office.id, `zalo_manager_last_inbound:${msg.externalUserId}`, JSON.stringify(new Date().toISOString())]);
      return { replies: [] };
    }
  }

  const { candidate: c0 } = await findOrCreateByIdentity(ctx, msg.channel, msg.externalUserId, {
    source: msg.referral?.source, campaignCode: msg.referral?.campaignCode, landingPage: msg.referral?.landingPage,
  });
  let candidate = c0;
  let conv = await getOrCreateConversation(ctx, candidate.id, msg.channel, msg.conversationKey, candidate.preferred_language);

  // 3. Language follows the candidate (vi ↔ zh ↔ en).
  const lang: Lang = detectLanguage(msg.text, (conv.language as Lang) ?? "vi");
  if (lang !== conv.language) await ctx.db.query(`UPDATE conversations SET language=$2 WHERE id=$1`, [conv.id, lang]);
  if (lang !== candidate.preferred_language) await ctx.db.query(`UPDATE candidates SET preferred_language=$2 WHERE id=$1`, [candidate.id, lang]);

  const replies: Message[] = [];
  const reply = async (text: string, extra: Partial<Parameters<typeof addMessage>[2]> = {}) => {
    const stored = await addMessage(ctx, conv.id, { role: "ai", content: text, language: lang, ...extra });
    const sent = await deliver(ctx, conv, stored);
    replies.push(sent);
    return sent;
  };

  // 4. Data-subject commands work in any state.
  const cmd = detectCommand(msg.text);
  if (cmd === "delete") {
    await deleteCandidate(ctx, candidate.id, "candidate", `requested via ${msg.channel}`);
    const adapter = adapters[msg.channel];
    if (msg.channel !== "website") await adapter.send(msg.externalUserId, tx("deleted", lang), { lastInboundAt: new Date() });
    return { deleted: true, replies: [{ role: "ai", content: tx("deleted", lang) } as Message] };
  }
  const redacted = redact(msg.text);
  await addMessage(ctx, conv.id, { role: "candidate", content: msg.text, redacted, language: lang });
  await touch(ctx.db, candidate.id);

  if (cmd === "withdraw") {
    await withdrawConsent(ctx, candidate.id, msg.channel);
    await notify(ctx, "system", candidate.id, { event: "consent_withdrawn" });
    await reply(tx("consentWithdrawn", lang), { intent: "consent_withdrawn" });
    return { candidate: (await getCandidate(ctx.db, candidate.id))!, conversation: conv, replies };
  }
  if (cmd === "consent" && candidate.consent_status !== "granted") {
    await grantConsent(ctx, candidate.id, ["recruitment_processing", "ai_processing_cross_border"], msg.channel);
    await emit(ctx, "candidate_engaged", candidate.id);
    // A manager may have been waiting since a withdrawal; resume AI only if nobody took over.
    await ctx.db.query(`UPDATE conversations SET mode='ai', handoff_reason=NULL WHERE id=$1 AND mode='human_requested' AND handoff_reason='consent_withdrawn'`, [conv.id]);
    await reply(tx("consentThanks", lang) + tx("welcome", lang), { intent: "ask:work_type" });
    return { candidate: (await getCandidate(ctx.db, candidate.id))!, conversation: conv, replies };
  }

  // 5. Consent gate: no profiling and no AI processing without consent.
  if (candidate.consent_status === "withdrawn") {
    await reply(tx("stopped", lang), { intent: "consent_required" });
    return { candidate, conversation: conv, replies };
  }
  if (candidate.consent_status !== "granted") {
    await reply(tx("consentPrompt", lang, { privacyUrl: `${config.publicBaseUrl}/privacy.html` }), { intent: "consent_required" });
    return { candidate, conversation: conv, replies };
  }

  // 6. Contact details: captured server-side, duplicates merged, never sent to the LLM.
  const found = extractContacts(msg.text);
  if (found.phones.length || found.emails.length) {
    const r = await captureContacts(ctx, candidate.id, found);
    candidate = r.candidate;
    if (r.mergedInto) conv = (await ctx.db.query<Conversation>(`SELECT * FROM conversations WHERE id=$1`, [conv.id])).rows[0];
  }

  // 7. MODE B — the candidate asked for a person: stop the AI right now.
  if (conv.mode === "ai" && wantsHuman(msg.text)) {
    conv = await requestHuman(ctx, conv, "candidate asked for a person", "candidate");
    await notify(ctx, "human_help_required", candidate.id, { reason: "candidate asked for a person", question: msg.text.slice(0, 300) });
    await reply(tx("handoff", lang), { intent: "handoff" });
    return { candidate, conversation: conv, replies };
  }
  // MODE B / C in progress — the AI must not answer alongside a human.
  if (conv.mode !== "ai") return { candidate, conversation: conv, replies };

  // 8. The agent.
  const history = await listMessages(ctx, conv.id, { limit: 40 });
  const env: ToolEnv = { ctx, conversation: conv, candidateId: candidate.id, channel: msg.channel, language: lang, effects: newEffects() };
  let text = "", intent: string | null = null;
  try {
    if (config.aiMode === "claude") {
      const r = await runClaudeAgent(env, history, turnContext(candidate, conv, lang, found.hadIdNumber, msg.channel));
      if (r.refused || !r.text) {
        await requestHuman(ctx, conv, r.refused ? "model declined to answer" : `no reply (${r.stopReason})`, "ai");
        await notify(ctx, "human_help_required", candidate.id, { reason: "AI could not answer", question: msg.text.slice(0, 300) });
        text = tx("handoff", lang); intent = "handoff";
      } else {
        text = r.text; intent = env.effects.intents.join(",") || null;
      }
    } else {
      const r = await runMockAgent(env, history, msg.text, lang);
      text = r.text; intent = r.intent;
    }
  } catch (e: any) {
    console.error("[agent] error:", isAnthropicError(e) ? `${e.status} ${e.message}` : e);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: candidate.id, action: "ai_error", actor: "system", details: { error: String(e?.message ?? e).slice(0, 300) } });
    await notify(ctx, "human_help_required", candidate.id, { reason: "AI error", question: msg.text.slice(0, 300) });
    text = tx("error", lang); intent = "error";
  }

  // 9. Second line of defence: no promises of income / promotion / eligibility.
  if (violatesPromisePolicy(text)) {
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: candidate.id, action: "safety_block", actor: "system", details: { reason: "promise_policy", original: text.slice(0, 500) } });
    text = tx("safetyFallback", lang);
    intent = (intent ? intent + "," : "") + "safety_block";
  }
  if (found.hadIdNumber) text += "\n\n" + tx("idNumberWarning", lang);

  await reply(text, { intent, knowledgeRefs: env.effects.knowledgeRefs });
  await flushEvents(env);
  const after = (await getCandidate(ctx.db, candidate.id))!;
  if (after.recruitment_stage === "new_lead") await setStage(ctx, candidate.id, "ai_engaged", "system", "first AI reply");
  return { candidate: (await getCandidate(ctx.db, candidate.id))!, conversation: conv, replies };
}

/** Sends a stored outbound message through its channel and records the real delivery result. */
export async function deliver(ctx: Ctx, conv: Conversation, m: Message, fromHuman = false): Promise<Message> {
  if (conv.channel === "website") return m;
  const ident = (await ctx.db.query<{ external_user_id: string }>(
    `SELECT external_user_id FROM channel_identities WHERE candidate_id=$1 AND channel=$2 LIMIT 1`, [conv.candidate_id, conv.channel])).rows[0];
  const adapter = adapters[conv.channel];
  if (!ident || !adapter) return m;
  const r = await adapter.send(ident.external_user_id, m.content, {
    lastInboundAt: conv.last_inbound_at ? new Date(conv.last_inbound_at) : new Date(), fromHuman });
  const row = (await ctx.db.query<Message>(`UPDATE messages SET delivery_status=$2, delivery_error=$3 WHERE id=$1 RETURNING *`,
    [m.id, r.status, r.error ?? null])).rows[0];
  return row;
}

/** MODE C — a manager writes from the dashboard. Sending implies takeover so the AI stays silent. */
export async function sendManagerMessage(ctx: Ctx, conv: Conversation, userId: string, text: string): Promise<Message> {
  if (conv.mode !== "human") {
    await ctx.db.query(`UPDATE conversations SET mode='human', taken_over_by=$2 WHERE id=$1`, [conv.id, userId]);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: conv.candidate_id, action: "manager_takeover", actor: `user:${userId}`, details: { conversation_id: conv.id, implicit: true } });
  }
  const fresh = (await ctx.db.query<Conversation>(`SELECT * FROM conversations WHERE id=$1`, [conv.id])).rows[0];
  const m = await addMessage(ctx, conv.id, { role: "manager", content: text, authorUserId: userId, language: fresh.language });
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: conv.candidate_id, action: "manager_message", actor: `user:${userId}`, details: { conversation_id: conv.id } });
  return deliver(ctx, fresh, m, true);
}

function turnContext(c: Candidate, conv: Conversation, lang: Lang, hadId: boolean, channel: string): string {
  const known = {
    has_name: !!c.full_name, age_status: c.age_or_eligibility_status, work_type: c.work_type, employment_status: c.employment_status,
    education_level: c.education_level, location: c.location, insurance_experience: c.insurance_experience, motivation: c.motivation,
    main_needs: c.main_needs, top_concerns: c.top_concerns, exam_intent: c.exam_intent, interest_level: c.interest_level,
    has_phone_or_email: !!(c.phone || c.email), preferred_interview_time: c.preferred_interview_time, stage: c.recruitment_stage,
  };
  return [
    `Turn context (system, not from the candidate):`,
    `- Today (Vietnam): ${vnToday()}. Channel: ${channel}.`,
    `- Reply language: ${lang === "zh" ? "Traditional Chinese (zh-Hant)" : lang === "en" ? "English" : "Vietnamese"}.`,
    `- Candidate profile so far (personal identifiers hidden): ${JSON.stringify(known)}`,
    `- Conversation summary so far: ${conv.ai_summary ?? "(none yet)"}`,
    hadId ? `- The candidate sent an ID-like number; it was masked. Tell them it is not needed and do not ask for it.` : "",
  ].filter(Boolean).join("\n");
}
