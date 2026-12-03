import type { Queryable } from "../db/client.js";
import type { Channel } from "../channels/types.js";
import { normalizePhone } from "../lib/pii.js";
import { audit, nextCandidateCode, ALL_STAGES, type Actor, type Ctx, type Stage } from "./core.js";

export interface Candidate {
  id: string; office_id: string; candidate_code: string; full_name: string | null; phone: string | null;
  phone_normalized: string | null; zalo_user_id: string | null; email: string | null; preferred_language: "vi" | "zh" | "en";
  age_or_eligibility_status: string; education_level: string | null; employment_status: string | null; location: string | null;
  work_type: "full_time" | "part_time" | "undecided"; insurance_experience: string | null; license_status: string;
  recruitment_stage: Stage; lead_source: string; campaign_id: string | null; landing_page: string | null;
  consent_status: "none" | "granted" | "withdrawn"; consent_timestamp: string | null; assigned_manager: string | null;
  interest_level: string; motivation: string | null; main_needs: string | null; top_concerns: string[]; exam_intent: string;
  preferred_interview_time: string | null; ai_summary: string | null; last_activity_at: string; created_at: string; updated_at: string;
}

/** Fields the AI agent may write. Contact fields are captured server-side, never by the model. */
export const AI_PROFILE_FIELDS = [
  "full_name", "age_or_eligibility_status", "education_level", "employment_status", "location", "work_type",
  "insurance_experience", "motivation", "main_needs", "top_concerns", "exam_intent", "interest_level",
  "preferred_interview_time", "ai_summary", "preferred_language",
] as const;

/** Fields a manager may write from the dashboard. */
export const MANAGER_FIELDS = [
  ...AI_PROFILE_FIELDS, "phone", "email", "license_status", "assigned_manager", "lead_source", "campaign_id",
] as const;

const PII_FIELDS = new Set(["full_name", "phone", "email"]);

export async function getCandidate(q: Queryable, id: string): Promise<Candidate | null> {
  return (await q.query<Candidate>(`SELECT * FROM candidates WHERE id=$1`, [id])).rows[0] ?? null;
}

export async function resolveCampaign(ctx: Ctx, code?: string | null): Promise<string | null> {
  if (!code) return null;
  const r = await ctx.db.query<{ id: string }>(
    `SELECT id FROM recruitment_campaigns WHERE office_id=$1 AND campaign_code=$2`, [ctx.office.id, code.trim().toLowerCase().slice(0, 80)]);
  return r.rows[0]?.id ?? null;
}

/**
 * Returns the candidate behind a platform identity, creating an anonymous lead the first time
 * (RULE 01: new talent → candidate record, source recorded).
 */
export async function findOrCreateByIdentity(
  ctx: Ctx,
  channel: Channel,
  externalUserId: string,
  attribution: { source?: string; campaignCode?: string; landingPage?: string; referrer?: string; language?: string } = {},
): Promise<{ candidate: Candidate; created: boolean }> {
  const existing = await ctx.db.query<{ candidate_id: string }>(
    `SELECT candidate_id FROM channel_identities WHERE channel=$1 AND external_user_id=$2`, [channel, externalUserId]);
  if (existing.rows[0]) {
    const c = await getCandidate(ctx.db, existing.rows[0].candidate_id);
    if (c) return { candidate: c, created: false };
  }
  const campaignId = await resolveCampaign(ctx, attribution.campaignCode);
  const source = normaliseSource(attribution.source ?? channel);
  const lang = (["vi", "zh", "en"].includes(attribution.language ?? "") ? attribution.language : "vi") as string;
  const candidate = await ctx.db.tx(async (q) => {
    const code = await nextCandidateCode(q, ctx.office.id);
    const c = (await q.query<Candidate>(
      `INSERT INTO candidates(office_id, candidate_code, lead_source, campaign_id, landing_page, referrer, preferred_language, zalo_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [ctx.office.id, code, source, campaignId, attribution.landingPage?.slice(0, 300) ?? null,
       attribution.referrer?.slice(0, 300) ?? null, lang, channel === "zalo" ? externalUserId : null],
    )).rows[0];
    await q.query(`INSERT INTO channel_identities(candidate_id, channel, external_user_id) VALUES ($1,$2,$3)`, [c.id, channel, externalUserId]);
    await audit(q, { officeId: ctx.office.id, candidateId: c.id, action: "candidate_created", actor: "system",
      details: { channel, source, campaign_id: campaignId, candidate_code: code } });
    return c;
  });
  return { candidate, created: true };
}

export function normaliseSource(s: string): string {
  const v = s.toLowerCase().trim();
  const map: Record<string, string> = { fb: "facebook", messenger: "facebook", web: "website", qr: "qr_code", ads: "paid_ads", ad: "paid_ads" };
  const out = map[v] ?? v;
  return ["website", "zalo", "facebook", "tiktok", "threads", "qr_code", "paid_ads", "referral"].includes(out) ? out : "website";
}

/** Updates allowed fields, records an audit entry per change (values of personal fields are not logged). */
export async function updateCandidate(
  ctx: Ctx, id: string, patch: Record<string, unknown>, actor: Actor, allowed: readonly string[],
): Promise<Candidate> {
  const before = await getCandidate(ctx.db, id);
  if (!before) throw new Error("candidate not found");
  const sets: string[] = [], vals: unknown[] = [], changes: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!allowed.includes(k) || v === undefined) continue;
    let value: unknown = typeof v === "string" ? v.trim().slice(0, 1000) : v;
    if (value === "") value = null;
    if (k === "top_concerns") {
      const merged = [...new Set([...(before.top_concerns ?? []), ...((Array.isArray(v) ? v : []) as string[]).map((s) => String(s).slice(0, 120))])].slice(0, 12);
      value = merged;
    }
    if (JSON.stringify((before as any)[k]) === JSON.stringify(value)) continue;
    vals.push(value);
    sets.push(`${k}=$${vals.length}`);
    changes[k] = PII_FIELDS.has(k) ? "(updated)" : value;
    if (k === "phone") {
      vals.push(value ? normalizePhone(String(value)) : null);
      sets.push(`phone_normalized=$${vals.length}`);
    }
  }
  if (!sets.length) return before;
  vals.push(id);
  const c = (await ctx.db.query<Candidate>(
    `UPDATE candidates SET ${sets.join(", ")}, updated_at=now() WHERE id=$${vals.length} RETURNING *`, vals)).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: id, action: "candidate_updated", actor, details: changes });
  return c;
}

export async function setStage(ctx: Ctx, id: string, stage: Stage, actor: Actor, note?: string): Promise<Candidate> {
  if (!ALL_STAGES.includes(stage)) throw new Error(`invalid stage ${stage}`);
  const before = await getCandidate(ctx.db, id);
  if (!before) throw new Error("candidate not found");
  if (before.recruitment_stage === stage) return before;
  const c = (await ctx.db.query<Candidate>(
    `UPDATE candidates SET recruitment_stage=$1, updated_at=now() WHERE id=$2 RETURNING *`, [stage, id])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: id, action: "stage_changed", actor,
    details: { from: before.recruitment_stage, to: stage, note: note ?? null } });
  return c;
}

export async function touch(q: Queryable, id: string) {
  await q.query(`UPDATE candidates SET last_activity_at=now() WHERE id=$1`, [id]);
}

/**
 * Stores contact details captured from a message and runs duplicate detection:
 * if another candidate of the office already has the same phone or e-mail, the newer record is merged
 * into the older one (identities, conversations, interviews and history move over; nothing is lost).
 */
export async function captureContacts(
  ctx: Ctx, id: string, found: { phones: string[]; emails: string[] },
): Promise<{ candidate: Candidate; mergedInto?: string }> {
  let c = await getCandidate(ctx.db, id);
  if (!c) throw new Error("candidate not found");
  const patch: Record<string, unknown> = {};
  if (found.phones[0] && !c.phone) patch.phone = found.phones[0];
  if (found.emails[0] && !c.email) patch.email = found.emails[0];
  if (Object.keys(patch).length) c = await updateCandidate(ctx, id, patch, "system", ["phone", "email"]);

  const dup = (await ctx.db.query<{ id: string }>(
    `SELECT id FROM candidates
      WHERE office_id=$1 AND id<>$2 AND anonymized_at IS NULL
        AND ((phone_normalized IS NOT NULL AND phone_normalized=$3) OR (email IS NOT NULL AND lower(email)=lower($4)))
      ORDER BY created_at ASC LIMIT 1`,
    [ctx.office.id, id, c.phone_normalized, c.email ?? ""])).rows[0];
  if (!dup) return { candidate: c };
  const kept = await mergeCandidates(ctx, dup.id, id, "system");
  return { candidate: kept, mergedInto: kept.id };
}

/** Moves everything from `dropId` into `keepId`, then deletes `dropId`. */
export async function mergeCandidates(ctx: Ctx, keepId: string, dropId: string, actor: Actor): Promise<Candidate> {
  return ctx.db.tx(async (q) => {
    const keep = (await q.query<Candidate>(`SELECT * FROM candidates WHERE id=$1`, [keepId])).rows[0];
    const drop = (await q.query<Candidate>(`SELECT * FROM candidates WHERE id=$1`, [dropId])).rows[0];
    if (!keep || !drop) throw new Error("candidate not found");
    for (const t of ["channel_identities", "conversations", "interviews", "consent_records", "tasks", "notifications"]) {
      await q.query(`UPDATE ${t} SET candidate_id=$1 WHERE candidate_id=$2`, [keepId, dropId]);
    }
    const hasTraining = (await q.query(`SELECT 1 FROM training_progress WHERE candidate_id=$1`, [keepId])).rows.length;
    if (!hasTraining) await q.query(`UPDATE training_progress SET candidate_id=$1 WHERE candidate_id=$2`, [keepId, dropId]);
    // Fill gaps in the kept record with the newer record's values; newer consent wins.
    const fill = ["full_name", "phone", "phone_normalized", "email", "zalo_user_id", "education_level", "employment_status",
      "location", "insurance_experience", "motivation", "main_needs", "preferred_interview_time", "ai_summary"] as const;
    const sets: string[] = [], vals: unknown[] = [];
    for (const f of fill) if (!keep[f] && drop[f]) { vals.push(drop[f]); sets.push(`${f}=$${vals.length}`); }
    if (keep.work_type === "undecided" && drop.work_type !== "undecided") { vals.push(drop.work_type); sets.push(`work_type=$${vals.length}`); }
    if (drop.consent_timestamp && (!keep.consent_timestamp || drop.consent_timestamp > keep.consent_timestamp)) {
      vals.push(drop.consent_status, drop.consent_timestamp); sets.push(`consent_status=$${vals.length - 1}`, `consent_timestamp=$${vals.length}`);
    }
    vals.push([...new Set([...(keep.top_concerns ?? []), ...(drop.top_concerns ?? [])])]); sets.push(`top_concerns=$${vals.length}`);
    vals.push(keepId);
    await q.query(`UPDATE candidates SET ${sets.join(", ")}, last_activity_at=now(), updated_at=now() WHERE id=$${vals.length}`, vals);
    await q.query(`DELETE FROM candidates WHERE id=$1`, [dropId]);
    await q.query(`UPDATE activity_logs SET candidate_id=$1 WHERE candidate_id=$2`, [keepId, dropId]);
    await audit(q, { officeId: ctx.office.id, candidateId: keepId, action: "candidate_merged", actor,
      details: { merged_code: drop.candidate_code, reason: "same phone or e-mail" } });
    return (await q.query<Candidate>(`SELECT * FROM candidates WHERE id=$1`, [keepId])).rows[0];
  });
}

/** Right to erasure: removes the candidate and everything linked to it. The audit log keeps only the code. */
export async function deleteCandidate(ctx: Ctx, id: string, actor: Actor, reason: string) {
  const c = await getCandidate(ctx.db, id);
  if (!c) return false;
  await ctx.db.tx(async (q) => {
    await q.query(`DELETE FROM candidates WHERE id=$1`, [id]); // cascades to identities, conversations, messages, interviews, training, consent, tasks, notifications
    await q.query(`UPDATE activity_logs SET details = jsonb_build_object('redacted', true) WHERE candidate_id=$1`, [id]);
    await audit(q, { officeId: ctx.office.id, candidateId: id, action: "candidate_deleted", actor,
      details: { candidate_code: c.candidate_code, reason } });
  });
  return true;
}

/** Right of access / portability: everything we hold about one candidate. */
export async function exportCandidate(ctx: Ctx, id: string) {
  const c = await getCandidate(ctx.db, id);
  if (!c) return null;
  const q = (sql: string) => ctx.db.query(sql, [id]).then((r) => r.rows);
  return {
    exported_at: new Date().toISOString(),
    candidate: c,
    channel_identities: await q(`SELECT channel, created_at FROM channel_identities WHERE candidate_id=$1`),
    consent_records: await q(`SELECT * FROM consent_records WHERE candidate_id=$1 ORDER BY consent_timestamp`),
    conversations: await q(`SELECT id, channel, language, ai_summary, mode, created_at FROM conversations WHERE candidate_id=$1`),
    messages: await q(`SELECT m.conversation_id, m.role, m.content, m.created_at FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.candidate_id=$1 ORDER BY m.created_at`),
    interviews: await q(`SELECT * FROM interviews WHERE candidate_id=$1`),
    training_progress: await q(`SELECT * FROM training_progress WHERE candidate_id=$1`),
    activity: await q(`SELECT action, actor, details, created_at FROM activity_logs WHERE candidate_id=$1 ORDER BY created_at`),
  };
}
