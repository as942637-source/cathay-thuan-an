import { audit, getSetting, type Actor, type Ctx, type InterviewSettings } from "./core.js";
import { setStage, getCandidate } from "./candidates.js";

const VN_OFFSET_MS = 7 * 3600_000; // Asia/Ho_Chi_Minh, no DST

export function vnToday(now = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const isoWeekday = (date: string) => ((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7) + 1;

export interface Slot { date: string; time: string }

/** Free interview slots from the office calendar settings, minus slots already requested or confirmed. */
export async function availableSlots(ctx: Ctx, fromDate?: string, limit = 12): Promise<Slot[]> {
  const s = await getSetting<InterviewSettings>(ctx, "interview");
  const today = vnToday();
  const start = fromDate && fromDate > today ? fromDate : addDays(today, 1);
  const end = addDays(today, s.daysAhead);
  const taken = new Set((await ctx.db.query<{ d: string; t: string }>(
    `SELECT to_char(i.interview_date,'YYYY-MM-DD') AS d, to_char(i.interview_time,'HH24:MI') AS t
       FROM interviews i JOIN candidates c ON c.id=i.candidate_id
      WHERE c.office_id=$1 AND i.status IN ('requested','confirmed','rescheduled') AND i.interview_date BETWEEN $2 AND $3`,
    [ctx.office.id, start, end])).rows.map((r) => `${r.d} ${r.t}`));
  const out: Slot[] = [];
  for (let d = start; d <= end && out.length < limit; d = addDays(d, 1)) {
    if (!s.weekdays.includes(isoWeekday(d))) continue;
    for (const t of s.times) if (!taken.has(`${d} ${t}`) && out.length < limit) out.push({ date: d, time: t });
  }
  return out;
}

export async function isSlotAvailable(ctx: Ctx, date: string, time: string) {
  const slots = await availableSlots(ctx, date, 200);
  return slots.some((s) => s.date === date && s.time === time);
}

/**
 * Candidate-side booking: creates a REQUEST. It is never "confirmed" until a manager confirms it,
 * because there is no live calendar integration (rule: do not pretend a booking succeeded).
 */
export async function requestInterview(ctx: Ctx, candidateId: string, date: string, time: string, via: string, actor: Actor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { ok: false as const, error: "invalid_format" };
  if (!(await isSlotAvailable(ctx, date, time))) return { ok: false as const, error: "slot_unavailable", alternatives: await availableSlots(ctx, date, 5) };
  const open = (await ctx.db.query(`SELECT id FROM interviews WHERE candidate_id=$1 AND status IN ('requested','confirmed','rescheduled')`, [candidateId])).rows[0];
  if (open) {
    await ctx.db.query(`UPDATE interviews SET interview_date=$2, interview_time=$3, status='requested', updated_at=now() WHERE id=$1`, [open.id, date, time]);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "interview_rerequested", actor, details: { interview_id: open.id, date, time } });
    return { ok: true as const, interviewId: open.id as string, status: "requested" };
  }
  const s = await getSetting<InterviewSettings>(ctx, "interview");
  const r = (await ctx.db.query<{ id: string }>(
    `INSERT INTO interviews(candidate_id, interview_date, interview_time, status, requested_via, location) VALUES ($1,$2,$3,'requested',$4,$5) RETURNING id`,
    [candidateId, date, time, via, s.location.vi])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "interview_requested", actor, details: { interview_id: r.id, date, time, via } });
  const c = await getCandidate(ctx.db, candidateId);
  if (c && ["new_lead", "ai_engaged", "interested", "follow_up_later"].includes(c.recruitment_stage)) {
    await setStage(ctx, candidateId, "interview_scheduled", actor, "interview requested");
  }
  return { ok: true as const, interviewId: r.id, status: "requested" };
}

export async function updateInterview(
  ctx: Ctx, id: string, patch: { status?: string; interview_date?: string; interview_time?: string; notes?: string; interviewer?: string | null; location?: string },
  userId: string,
) {
  const cur = (await ctx.db.query(`SELECT i.* FROM interviews i JOIN candidates c ON c.id=i.candidate_id WHERE i.id=$1 AND c.office_id=$2`, [id, ctx.office.id])).rows[0];
  if (!cur) throw new Error("not found");
  const statuses = ["requested", "confirmed", "rescheduled", "cancelled", "completed", "no_show"];
  if (patch.status && !statuses.includes(patch.status)) throw new Error("invalid status");
  const r = (await ctx.db.query(
    `UPDATE interviews SET status=COALESCE($2,status), interview_date=COALESCE($3,interview_date), interview_time=COALESCE($4,interview_time),
       notes=COALESCE($5,notes), interviewer=COALESCE($6,interviewer), location=COALESCE($7,location), updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, patch.status ?? null, patch.interview_date ?? null, patch.interview_time ?? null, patch.notes ?? null, patch.interviewer ?? null, patch.location ?? null])).rows[0];
  await audit(ctx.db, { officeId: ctx.office.id, candidateId: cur.candidate_id, action: "interview_updated", actor: `user:${userId}`,
    details: { interview_id: id, ...patch, notes: patch.notes ? "(updated)" : undefined } });
  if (patch.status === "completed") {
    const c = await getCandidate(ctx.db, cur.candidate_id);
    if (c && ["interview_scheduled", "interested", "ai_engaged"].includes(c.recruitment_stage)) await setStage(ctx, c.id, "interview_completed", `user:${userId}`);
  }
  return r;
}

/* ------------------------------------------------------------------ training / licensing */

export async function ensureTraining(ctx: Ctx, candidateId: string, actor: Actor) {
  const r = await ctx.db.query(
    `INSERT INTO training_progress(candidate_id) VALUES ($1) ON CONFLICT (candidate_id) DO NOTHING RETURNING id`, [candidateId]);
  if (r.rows[0]) await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "training_record_created", actor, details: {} });
  return (await ctx.db.query(`SELECT * FROM training_progress WHERE candidate_id=$1`, [candidateId])).rows[0];
}

export async function updateTraining(ctx: Ctx, candidateId: string, patch: Record<string, unknown>, userId: string) {
  await ensureTraining(ctx, candidateId, `user:${userId}`);
  const allowed = ["training_stage", "exam_status", "exam_date", "certificate_status", "training_notes"];
  const sets: string[] = [], vals: unknown[] = [];
  for (const k of allowed) if (patch[k] !== undefined) { vals.push(patch[k] === "" ? null : patch[k]); sets.push(`${k}=$${vals.length}`); }
  if (!sets.length) return ensureTraining(ctx, candidateId, `user:${userId}`);
  vals.push(candidateId);
  const r = (await ctx.db.query(`UPDATE training_progress SET ${sets.join(", ")}, updated_at=now() WHERE candidate_id=$${vals.length} RETURNING *`, vals)).rows[0];
  // Keep the candidate's licence status and pipeline stage in step with the training record.
  const lic = r.certificate_status === "issued" ? "licensed" : r.exam_status === "passed" ? "passed" : r.exam_status === "registered" ? "exam_registered" : "preparing";
  await ctx.db.query(`UPDATE candidates SET license_status=$2, updated_at=now() WHERE id=$1`, [candidateId, lic]);
  const c = await getCandidate(ctx.db, candidateId);
  if (c) {
    if ((lic === "passed" || lic === "licensed") && !["license_obtained", "onboarding", "joined"].includes(c.recruitment_stage)) await setStage(ctx, candidateId, "license_obtained", `user:${userId}`);
    else if (lic === "preparing" || lic === "exam_registered") {
      if (["interview_completed", "interview_scheduled", "interested"].includes(c.recruitment_stage)) await setStage(ctx, candidateId, "exam_preparation", `user:${userId}`);
    }
  }
  await audit(ctx.db, { officeId: ctx.office.id, candidateId, action: "training_updated", actor: `user:${userId}`, details: patch });
  return r;
}
