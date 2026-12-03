import { config } from "../lib/config.js";
import { zaloAdapter } from "../channels/adapters.js";
import type { Ctx } from "./core.js";

export type NotificationType =
  | "new_lead" | "interview_request" | "high_interest" | "exam_preparation"
  | "human_help_required" | "knowledge_conflict" | "knowledge_gap" | "follow_up_due" | "system";

const TITLES: Record<NotificationType, string> = {
  new_lead: "NEW LEAD",
  interview_request: "INTERVIEW REQUEST",
  high_interest: "HIGH INTEREST",
  exam_preparation: "EXAM PREPARATION",
  human_help_required: "HUMAN HELP REQUIRED",
  knowledge_conflict: "KNOWLEDGE CONFLICT",
  knowledge_gap: "UNANSWERED QUESTION",
  follow_up_due: "FOLLOW-UP TO REVIEW",
  system: "SYSTEM",
};

const NEXT_STEP: Record<NotificationType, string> = {
  new_lead: "Xem hồ sơ và chào hỏi ứng viên trong 24 giờ.",
  interview_request: "Xác nhận hoặc đổi lịch phỏng vấn trong Dashboard.",
  high_interest: "Gọi hoặc nhắn Zalo cho ứng viên càng sớm càng tốt.",
  exam_preparation: "Gửi lịch học và hướng dẫn đăng ký thi chứng chỉ.",
  human_help_required: "Mở hội thoại và nhấn HUMAN TAKEOVER để trả lời.",
  knowledge_conflict: "Kiểm tra hai tài liệu mâu thuẫn trong Knowledge và lưu trữ bản cũ.",
  knowledge_gap: "Bổ sung tài liệu đã duyệt cho câu hỏi này, rồi trả lời ứng viên.",
  follow_up_due: "Duyệt nhiệm vụ theo dõi trước khi liên hệ.",
  system: "",
};

/**
 * Records a notification for the office dashboard (always) and tries to push it to the managers'
 * Zalo (only when the Zalo OA is configured AND the manager has a zalo_user_id that follows the OA).
 * The stored zalo_status tells the truth about what happened — never "sent" unless Zalo accepted it.
 */
export async function notify(
  ctx: Ctx,
  type: NotificationType,
  candidateId: string | null,
  extra: Record<string, unknown> = {},
): Promise<{ id: string; zalo_status: string }> {
  let payload: Record<string, unknown> = { ...extra, next_step: NEXT_STEP[type] };
  if (candidateId) {
    const c = (await ctx.db.query(
      `SELECT c.candidate_code, c.full_name, c.phone, c.work_type, c.lead_source, c.recruitment_stage, c.ai_summary
         FROM candidates c WHERE c.id=$1`, [candidateId])).rows[0];
    if (c) payload = { ...c, ...payload };
  }
  const title = TITLES[type];
  const managers = (await ctx.db.query<{ zalo_user_id: string | null }>(
    `SELECT zalo_user_id FROM admin_users WHERE office_id=$1 AND active AND role='super_admin'`, [ctx.office.id])).rows;

  let zaloStatus: string = "not_configured", zaloError: string | null = null;
  const st = zaloAdapter.status();
  const targets = managers.map((m) => m.zalo_user_id).filter((x): x is string => !!x);
  if (type !== "system" && targets.length && (st.configured || config.channelSandbox)) {
    const text = formatForZalo(title, payload);
    // A manager who follows the OA and messaged it recently can receive consultation messages.
    // The window applies to managers too; outside it the dashboard is the source of truth.
    const lastInbound = await lastManagerInbound(ctx, targets[0]);
    const r = await zaloAdapter.send(targets[0], text, { lastInboundAt: lastInbound, fromHuman: false });
    zaloStatus = r.status === "sent" ? "sent" : r.status === "mock" ? "mock" : r.status === "blocked_policy" ? "skipped" : "failed";
    zaloError = r.error ?? null;
    if (!st.configured && r.status === "not_configured") zaloStatus = "not_configured";
  }

  const r = await ctx.db.query<{ id: string }>(
    `INSERT INTO notifications(office_id, type, candidate_id, title, payload, zalo_status, zalo_error)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
    [ctx.office.id, type, candidateId, title, JSON.stringify(payload), zaloStatus, zaloError],
  );
  return { id: r.rows[0].id, zalo_status: zaloStatus };
}

async function lastManagerInbound(ctx: Ctx, zaloUserId: string): Promise<Date | null> {
  const v = (await ctx.db.query<{ value: any }>(
    `SELECT value FROM office_settings WHERE office_id=$1 AND key=$2`, [ctx.office.id, `zalo_manager_last_inbound:${zaloUserId}`])).rows[0];
  return v ? new Date(v.value) : null;
}

function formatForZalo(title: string, p: Record<string, any>): string {
  const wt = p.work_type === "full_time" ? "Toàn thời gian" : p.work_type === "part_time" ? "Bán thời gian" : "Chưa chọn";
  return [
    `🔔 ${title}`,
    p.candidate_code ? `Mã: ${p.candidate_code}` : null,
    p.full_name ? `Tên: ${p.full_name}` : null,
    p.phone ? `Liên hệ: ${p.phone}` : null,
    p.work_type ? `Loại: ${wt}` : null,
    p.lead_source ? `Nguồn: ${p.lead_source}` : null,
    p.recruitment_stage ? `Tiến độ: ${p.recruitment_stage}` : null,
    p.ai_summary ? `Tóm tắt AI: ${String(p.ai_summary).slice(0, 400)}` : null,
    p.question ? `Câu hỏi: ${String(p.question).slice(0, 300)}` : null,
    p.next_step ? `Bước tiếp theo: ${p.next_step}` : null,
    `${config.publicBaseUrl}/admin/`,
  ].filter(Boolean).join("\n");
}
