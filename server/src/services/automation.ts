import { audit, getSetting, type Ctx } from "./core.js";
import { notify } from "./notifications.js";
import { ensureTraining } from "./interviews.js";
import { getCandidate } from "./candidates.js";

export type AutomationEvent =
  | "candidate_engaged"       // first message after consent
  | "work_type_full_time"
  | "work_type_part_time"
  | "interview_requested"
  | "exam_intent_yes"
  | "high_interest"
  | "stale_check";             // background job

export interface RuleDef {
  key: string;
  event: AutomationEvent;
  title: { vi: string; zh: string };
  steps: { vi: string; zh: string };
  defaults: Record<string, unknown>;
}

export const RULES: RuleDef[] = [
  { key: "RULE_01_NEW_TALENT", event: "candidate_engaged",
    title: { vi: "Ứng viên mới vào hệ thống", zh: "新人才進入系統" },
    steps: { vi: "Tạo hồ sơ → AI bắt đầu trò chuyện → ghi nguồn → báo Allen", zh: "建立人才紀錄 → AI 開始對話 → 記錄來源 → 通知 ALLEN" },
    defaults: { notify: true } },
  { key: "RULE_02_FULL_TIME", event: "work_type_full_time",
    title: { vi: "Ứng viên chọn toàn thời gian", zh: "求職者選擇正職" },
    steps: { vi: "Gắn nhãn FULL-TIME → thu thập thông tin cần thiết → báo Allen", zh: "標記 FULL-TIME → 取得必要資訊 → 通知 ALLEN" },
    defaults: { notify: true } },
  { key: "RULE_03_PART_TIME", event: "work_type_part_time",
    title: { vi: "Ứng viên chọn bán thời gian", zh: "求職者選擇兼職" },
    steps: { vi: "Gắn nhãn PART-TIME → giới thiệu chế độ bán thời gian → hỏi ý muốn phỏng vấn", zh: "標記 PART-TIME → 介紹兼職制度 → 詢問面談意願" },
    defaults: { notify: false } },
  { key: "RULE_04_INTERVIEW", event: "interview_requested",
    title: { vi: "Ứng viên đặt lịch phỏng vấn", zh: "求職者預約面談" },
    steps: { vi: "Tạo lịch (trạng thái CHỜ XÁC NHẬN) → báo Allen → gửi xác nhận đã nhận yêu cầu", zh: "建立面談紀錄（待確認）→ 通知 ALLEN → 發送已收到申請的確認" },
    defaults: { notify: true } },
  { key: "RULE_05_EXAM", event: "exam_intent_yes",
    title: { vi: "Ứng viên chuẩn bị thi chứng chỉ", zh: "求職者準備考照" },
    steps: { vi: "Tạo hồ sơ đào tạo → cập nhật trạng thái thi", zh: "建立 Training Record → 更新考照狀態" },
    defaults: { notify: true } },
  { key: "RULE_06_FOLLOW_UP", event: "stale_check",
    title: { vi: "Ứng viên chưa hoàn tất quy trình", zh: "求職者超過一段時間未完成流程" },
    steps: { vi: "Tạo nhiệm vụ theo dõi → Allen duyệt rồi mới liên hệ (không tự gửi tin)", zh: "建立待跟進任務 → 管理者審核後再聯絡（不自動發訊息）" },
    defaults: { idle_hours: 48 } },
  { key: "RULE_07_HIGH_INTEREST", event: "high_interest",
    title: { vi: "Ứng viên rất quan tâm", zh: "求職者明確表示想加入" },
    steps: { vi: "Báo Allen ưu tiên liên hệ", zh: "通知 ALLEN 優先聯絡" },
    defaults: { notify: true } },
];

export async function ensureRules(ctx: Ctx) {
  for (const r of RULES) {
    await ctx.db.query(
      `INSERT INTO automation_rules(office_id, rule_key, enabled, config) VALUES ($1,$2,true,$3) ON CONFLICT (office_id, rule_key) DO NOTHING`,
      [ctx.office.id, r.key, JSON.stringify(r.defaults)]);
  }
}

async function rule(ctx: Ctx, key: string) {
  return (await ctx.db.query<{ enabled: boolean; config: any }>(
    `SELECT enabled, config FROM automation_rules WHERE office_id=$1 AND rule_key=$2`, [ctx.office.id, key])).rows[0];
}

async function logRun(ctx: Ctx, key: string, candidateId: string | null, status: "done" | "skipped" | "failed", details: Record<string, unknown>) {
  await ctx.db.query(`INSERT INTO automation_runs(office_id, rule_key, candidate_id, status, details) VALUES ($1,$2,$3,$4,$5)`,
    [ctx.office.id, key, candidateId, status, JSON.stringify(details)]);
}

/** Runs every enabled rule listening to `event`. Never throws into the conversation path. */
export async function emit(ctx: Ctx, event: AutomationEvent, candidateId: string, data: Record<string, unknown> = {}) {
  for (const def of RULES.filter((r) => r.event === event)) {
    try {
      const r = await rule(ctx, def.key);
      if (!r?.enabled) { await logRun(ctx, def.key, candidateId, "skipped", { reason: "rule disabled" }); continue; }
      const cfg = { ...def.defaults, ...(r.config ?? {}) };
      const done: string[] = [];
      switch (def.key) {
        case "RULE_01_NEW_TALENT":
          if (cfg.notify) { await notify(ctx, "new_lead", candidateId); done.push("notified"); }
          break;
        case "RULE_02_FULL_TIME":
          if (cfg.notify) { await notify(ctx, "high_interest", candidateId, { reason: "full_time" }); done.push("notified"); }
          break;
        case "RULE_03_PART_TIME":
          if (cfg.notify) { await notify(ctx, "high_interest", candidateId, { reason: "part_time" }); done.push("notified"); }
          break;
        case "RULE_04_INTERVIEW":
          if (cfg.notify) { await notify(ctx, "interview_request", candidateId, data); done.push("notified"); }
          break;
        case "RULE_05_EXAM": {
          await ensureTraining(ctx, candidateId, "system");
          await ctx.db.query(`UPDATE candidates SET license_status='interested', updated_at=now() WHERE id=$1 AND license_status='none'`, [candidateId]);
          done.push("training_record");
          if (cfg.notify) { await notify(ctx, "exam_preparation", candidateId); done.push("notified"); }
          break;
        }
        case "RULE_07_HIGH_INTEREST":
          if (cfg.notify) { await notify(ctx, "high_interest", candidateId); done.push("notified"); }
          break;
      }
      await logRun(ctx, def.key, candidateId, "done", { event, actions: done });
    } catch (e: any) {
      await logRun(ctx, def.key, candidateId, "failed", { error: String(e?.message ?? e) });
    }
  }
}

/**
 * RULE 06 — run by the background job. Creates a follow-up task (pending manager review) for candidates
 * who went quiet mid-process. It never messages the candidate by itself.
 */
export async function runFollowUpRule(ctx: Ctx): Promise<number> {
  const r = await rule(ctx, "RULE_06_FOLLOW_UP");
  if (!r?.enabled) { await logRun(ctx, "RULE_06_FOLLOW_UP", null, "skipped", { reason: "rule disabled" }); return 0; }
  const hours = Number(r.config?.idle_hours ?? (await getSetting<number>(ctx, "followUpAfterHours")) ?? 48);
  const stale = (await ctx.db.query<{ id: string; candidate_code: string; assigned_manager: string | null }>(
    `SELECT c.id, c.candidate_code, c.assigned_manager FROM candidates c
      WHERE c.office_id=$1 AND c.consent_status='granted' AND c.anonymized_at IS NULL
        AND c.recruitment_stage IN ('ai_engaged','interested')
        AND c.last_activity_at < now() - make_interval(hours => $2::int)
        AND NOT EXISTS (SELECT 1 FROM tasks t WHERE t.candidate_id=c.id AND t.type='follow_up' AND t.status IN ('pending_review','approved'))`,
    [ctx.office.id, hours])).rows;
  for (const c of stale) {
    await ctx.db.query(
      `INSERT INTO tasks(office_id, candidate_id, type, title, due_at, status, created_by, assigned_to)
       VALUES ($1,$2,'follow_up',$3, now() + interval '1 day', 'pending_review', 'system', $4)`,
      [ctx.office.id, c.id, `Theo dõi ứng viên ${c.candidate_code} (không hoạt động ${hours}h)`, c.assigned_manager]);
    await audit(ctx.db, { officeId: ctx.office.id, candidateId: c.id, action: "follow_up_task_created", actor: "system", details: { idle_hours: hours } });
    await notify(ctx, "follow_up_due", c.id);
    await logRun(ctx, "RULE_06_FOLLOW_UP", c.id, "done", { actions: ["task_created_pending_review"] });
  }
  return stale.length;
}

export async function candidateLang(ctx: Ctx, candidateId: string) {
  return (await getCandidate(ctx.db, candidateId))?.preferred_language ?? "vi";
}
