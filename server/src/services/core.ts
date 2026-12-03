import type { Db, Queryable } from "../db/client.js";
import { config } from "../lib/config.js";

export interface Office { id: string; code: string; name: string; timezone: string }
export interface Ctx { db: Db; office: Office }

export type Actor = `user:${string}` | "ai" | "system" | "candidate";

export async function audit(
  q: Queryable,
  e: { officeId: string; candidateId?: string | null; action: string; actor: Actor; details?: Record<string, unknown> },
) {
  await q.query(
    `INSERT INTO activity_logs(office_id, candidate_id, action, actor, details) VALUES ($1,$2,$3,$4,$5)`,
    [e.officeId, e.candidateId ?? null, e.action, e.actor, JSON.stringify(e.details ?? {})],
  );
}

export async function ensureOffice(db: Db): Promise<Office> {
  const found = await db.query<Office>(`SELECT id, code, name, timezone FROM offices WHERE code=$1`, [config.officeCode]);
  if (found.rows[0]) return found.rows[0];
  const r = await db.query<Office>(
    `INSERT INTO offices(code, name) VALUES ($1,$2) RETURNING id, code, name, timezone`,
    [config.officeCode, config.officeName],
  );
  return r.rows[0];
}

/* ------------------------------------------------------------------ office settings */

export interface InterviewSettings {
  weekdays: number[];          // 1 = Monday … 7 = Sunday
  times: string[];             // "09:00"
  daysAhead: number;
  location: { vi: string; zh: string; en: string };
}

export const DEFAULT_SETTINGS = {
  interview: {
    weekdays: [1, 2, 3, 4, 5, 6],
    times: ["09:00", "10:30", "14:00", "15:30", "19:00"],
    daysAhead: 14,
    location: {
      vi: "Văn phòng Cathay Life Thuận An (địa chỉ sẽ được gửi khi xác nhận lịch) hoặc gọi video Zalo",
      zh: "國泰人壽順安辦公室（確認時間後提供地址）或 Zalo 視訊",
      en: "Cathay Life Thuận An office (address sent on confirmation) or Zalo video call",
    },
  } as InterviewSettings,
  /** Hours a conversation can be idle before RULE 06 proposes a follow-up task. */
  followUpAfterHours: 48,
  /** Shown in the widget and sent to channel users before any processing. */
  privacyNoticeVersion: config.consentTextVersion,
};

export async function getSetting<T>(ctx: Ctx, key: keyof typeof DEFAULT_SETTINGS): Promise<T> {
  const r = await ctx.db.query<{ value: T }>(`SELECT value FROM office_settings WHERE office_id=$1 AND key=$2`, [ctx.office.id, key]);
  return (r.rows[0]?.value ?? DEFAULT_SETTINGS[key]) as T;
}

export async function setSetting(ctx: Ctx, key: keyof typeof DEFAULT_SETTINGS, value: unknown) {
  await ctx.db.query(
    `INSERT INTO office_settings(office_id, key, value) VALUES ($1,$2,$3)
     ON CONFLICT (office_id, key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [ctx.office.id, key, JSON.stringify(value)],
  );
}

/* ------------------------------------------------------------------ helpers */

export const STAGES = [
  "new_lead", "ai_engaged", "interested", "interview_scheduled", "interview_completed",
  "exam_preparation", "license_obtained", "onboarding", "joined",
] as const;
export const SIDE_STAGES = ["not_interested", "follow_up_later", "disqualified", "withdrawn"] as const;
export type Stage = (typeof STAGES)[number] | (typeof SIDE_STAGES)[number];
export const ALL_STAGES: Stage[] = [...STAGES, ...SIDE_STAGES];

/** Stages the AI may set by itself. It can never disqualify, hire or record a licence. */
export const AI_ALLOWED_STAGES: Stage[] = ["ai_engaged", "interested", "interview_scheduled", "follow_up_later", "not_interested"];

export function stageRank(s: Stage) {
  const i = (STAGES as readonly string[]).indexOf(s);
  return i === -1 ? -1 : i;
}

export async function nextCandidateCode(q: Queryable, officeId: string): Promise<string> {
  const now = new Date();
  const ym = `${String(now.getUTCFullYear()).slice(2)}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const prefix = `TA-${ym}-`;
  const r = await q.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM candidates WHERE office_id=$1 AND candidate_code LIKE $2`,
    [officeId, prefix + "%"],
  );
  // Random suffix avoids collisions between concurrent inserts without a sequence per month.
  const seq = String(r.rows[0].n + 1).padStart(4, "0");
  return `${prefix}${seq}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
}
