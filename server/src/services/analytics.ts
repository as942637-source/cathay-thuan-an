import type { Ctx } from "./core.js";

const int = (v: unknown) => Number(v ?? 0);

/** Dashboard KPI tiles — computed live from the database. */
export async function overview(ctx: Ctx, scope: { userId?: string } = {}) {
  const p: unknown[] = [ctx.office.id];
  let own = "";
  if (scope.userId) { p.push(scope.userId); own = ` AND assigned_manager=$2`; }
  const r = (await ctx.db.query(`
    SELECT
      count(*)::int AS total_leads,
      count(*) FILTER (WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS new_today,
      count(*) FILTER (WHERE recruitment_stage IN ('interested','interview_scheduled','interview_completed'))::int AS interested,
      count(*) FILTER (WHERE work_type='full_time')::int AS full_time,
      count(*) FILTER (WHERE work_type='part_time')::int AS part_time,
      count(*) FILTER (WHERE recruitment_stage='interview_scheduled')::int AS interview_scheduled,
      count(*) FILTER (WHERE recruitment_stage='exam_preparation')::int AS exam_preparation,
      count(*) FILTER (WHERE recruitment_stage='joined')::int AS joined
    FROM candidates WHERE office_id=$1 AND anonymized_at IS NULL${own}`, p)).rows[0];
  const conv = (await ctx.db.query(`
    SELECT count(*) FILTER (WHERE cv.updated_at > now() - interval '24 hours')::int AS active,
           count(*) FILTER (WHERE cv.mode <> 'ai')::int AS waiting_human
      FROM conversations cv JOIN candidates c ON c.id=cv.candidate_id
     WHERE cv.office_id=$1${scope.userId ? " AND c.assigned_manager=$2" : ""}`, p)).rows[0];
  const pendingInterviews = (await ctx.db.query(`SELECT count(*)::int AS n FROM interviews i JOIN candidates c ON c.id=i.candidate_id WHERE c.office_id=$1 AND i.status='requested'`, [ctx.office.id])).rows[0].n;
  const unread = (await ctx.db.query(`SELECT count(*)::int AS n FROM notifications WHERE office_id=$1 AND read_at IS NULL`, [ctx.office.id])).rows[0].n;
  return { ...r, active_conversations: conv.active, waiting_human: conv.waiting_human, pending_interviews: pendingInterviews, unread_notifications: unread };
}

export function periodRange(period: "day" | "week" | "month", from?: string, to?: string) {
  const end = to ? new Date(to + "T23:59:59+07:00") : new Date();
  const start = from ? new Date(from + "T00:00:00+07:00")
    : new Date(end.getTime() - (period === "day" ? 1 : period === "week" ? 7 : 30) * 86400_000);
  return { start, end };
}

/**
 * Funnel over candidates CREATED in the period. A stage counts a candidate if they reached it
 * (current stage at or beyond it), so the funnel is monotonic.
 */
export async function funnel(ctx: Ctx, start: Date, end: Date) {
  const visitors = int((await ctx.db.query(`SELECT count(*) AS n FROM page_visits WHERE office_id=$1 AND created_at BETWEEN $2 AND $3`, [ctx.office.id, start, end])).rows[0].n);
  const r = (await ctx.db.query(`
    WITH c AS (SELECT * FROM candidates WHERE office_id=$1 AND created_at BETWEEN $2 AND $3),
    reached AS (
      SELECT c.*, (SELECT count(*) FROM interviews i WHERE i.candidate_id=c.id) AS n_int,
                  (SELECT count(*) FROM interviews i WHERE i.candidate_id=c.id AND i.status='completed') AS n_int_done,
                  (SELECT count(*) FROM training_progress t WHERE t.candidate_id=c.id) AS n_train
      FROM c)
    SELECT
      count(*)::int AS conversations,
      count(*) FILTER (WHERE consent_status='granted' OR consent_status='withdrawn')::int AS consented,
      count(*) FILTER (WHERE interest_level IN ('medium','high') OR recruitment_stage NOT IN ('new_lead','ai_engaged','not_interested','disqualified','withdrawn','follow_up_later'))::int AS interested,
      count(*) FILTER (WHERE n_int > 0)::int AS interviews_requested,
      count(*) FILTER (WHERE n_int_done > 0 OR recruitment_stage IN ('interview_completed','exam_preparation','license_obtained','onboarding','joined'))::int AS interviews_completed,
      count(*) FILTER (WHERE n_train > 0 OR recruitment_stage IN ('exam_preparation','license_obtained','onboarding','joined'))::int AS exam_started,
      count(*) FILTER (WHERE license_status IN ('passed','licensed') OR recruitment_stage IN ('license_obtained','onboarding','joined'))::int AS exam_passed,
      count(*) FILTER (WHERE recruitment_stage='joined')::int AS joined,
      count(*) FILTER (WHERE work_type='full_time')::int AS full_time,
      count(*) FILTER (WHERE work_type='part_time')::int AS part_time
    FROM reached`, [ctx.office.id, start, end])).rows[0];
  const steps = [
    { key: "visitors", value: visitors },
    { key: "conversations", value: r.conversations },
    { key: "interested", value: r.interested },
    { key: "interviews_requested", value: r.interviews_requested },
    { key: "interviews_completed", value: r.interviews_completed },
    { key: "exam_started", value: r.exam_started },
    { key: "exam_passed", value: r.exam_passed },
    { key: "joined", value: r.joined },
  ];
  const rate = (a: number, b: number) => (b ? +(a / b * 100).toFixed(1) : null);
  return {
    steps,
    rates: {
      interview_request_rate: rate(r.interviews_requested, r.conversations),
      interview_show_rate: rate(r.interviews_completed, r.interviews_requested),
      exam_start_rate: rate(r.exam_started, r.interviews_completed),
      exam_completion_rate: rate(r.exam_passed, r.exam_started),
      join_rate: rate(r.joined, r.conversations),
    },
    work_type: { full_time: r.full_time, part_time: r.part_time },
    consented: r.consented,
  };
}

export async function channelPerformance(ctx: Ctx, start: Date, end: Date) {
  const rows = (await ctx.db.query(`
    SELECT c.lead_source AS source,
           count(*)::int AS leads,
           count(*) FILTER (WHERE c.consent_status<>'none')::int AS qualified_conversations,
           count(*) FILTER (WHERE EXISTS (SELECT 1 FROM interviews i WHERE i.candidate_id=c.id))::int AS interviews,
           count(*) FILTER (WHERE c.recruitment_stage='joined')::int AS joined
      FROM candidates c
     WHERE c.office_id=$1 AND c.created_at BETWEEN $2 AND $3
     GROUP BY c.lead_source ORDER BY leads DESC`, [ctx.office.id, start, end])).rows;
  const visits = (await ctx.db.query(`SELECT source, count(*)::int AS n FROM page_visits WHERE office_id=$1 AND created_at BETWEEN $2 AND $3 GROUP BY source`, [ctx.office.id, start, end])).rows;
  const vmap = Object.fromEntries(visits.map((v: any) => [v.source, v.n]));
  return rows.map((r: any) => ({ ...r, visits: vmap[r.source] ?? 0 }));
}

export async function campaignPerformance(ctx: Ctx, start: Date, end: Date) {
  return (await ctx.db.query(`
    SELECT rc.id, rc.campaign_code, rc.campaign_name, rc.channel, rc.campaign_type, rc.status, rc.budget_vnd::bigint AS budget_vnd,
           count(c.id)::int AS leads,
           count(c.id) FILTER (WHERE EXISTS (SELECT 1 FROM interviews i WHERE i.candidate_id=c.id))::int AS interviews,
           count(c.id) FILTER (WHERE c.recruitment_stage='joined')::int AS joined,
           (SELECT count(*) FROM page_visits v WHERE v.campaign_id=rc.id AND v.created_at BETWEEN $2 AND $3)::int AS visits,
           CASE WHEN count(c.id) > 0 THEN round(rc.budget_vnd::numeric / count(c.id)) END AS cost_per_lead_vnd,
           CASE WHEN count(c.id) FILTER (WHERE c.recruitment_stage='joined') > 0
                THEN round(rc.budget_vnd::numeric / count(c.id) FILTER (WHERE c.recruitment_stage='joined')) END AS cost_per_join_vnd
      FROM recruitment_campaigns rc
      LEFT JOIN candidates c ON c.campaign_id=rc.id AND c.created_at BETWEEN $2 AND $3
     WHERE rc.office_id=$1
     GROUP BY rc.id ORDER BY leads DESC`, [ctx.office.id, start, end])).rows;
}

/** Leads per day for the trend chart. */
export async function dailySeries(ctx: Ctx, start: Date, end: Date) {
  return (await ctx.db.query(`
    SELECT to_char((created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 'YYYY-MM-DD') AS day,
           count(*)::int AS leads,
           count(*) FILTER (WHERE work_type='full_time')::int AS full_time,
           count(*) FILTER (WHERE work_type='part_time')::int AS part_time
      FROM candidates WHERE office_id=$1 AND created_at BETWEEN $2 AND $3
     GROUP BY 1 ORDER BY 1`, [ctx.office.id, start, end])).rows;
}

/**
 * AI INSIGHTS — computed from logged data (intents, knowledge refs, stage history).
 * Suggestions are advisory; nothing here changes company rules.
 */
export async function insights(ctx: Ctx, start: Date, end: Date) {
  const topTopics = (await ctx.db.query(`
    SELECT d.category, d.title, count(*)::int AS times_used
      FROM messages m
      JOIN conversations cv ON cv.id=m.conversation_id
      CROSS JOIN LATERAL jsonb_array_elements(m.knowledge_refs) ref
      JOIN knowledge_documents d ON d.id = (ref->>'documentId')::uuid
     WHERE cv.office_id=$1 AND m.created_at BETWEEN $2 AND $3
     GROUP BY d.category, d.title ORDER BY times_used DESC LIMIT 8`, [ctx.office.id, start, end])).rows;
  const gaps = (await ctx.db.query(`
    SELECT details->>'question' AS question, created_at FROM activity_logs
     WHERE office_id=$1 AND action='knowledge_gap' AND created_at BETWEEN $2 AND $3 ORDER BY created_at DESC LIMIT 10`, [ctx.office.id, start, end])).rows;
  const concerns = (await ctx.db.query(`
    SELECT lower(x) AS concern, count(*)::int AS n FROM candidates c, unnest(c.top_concerns) x
     WHERE c.office_id=$1 AND c.created_at BETWEEN $2 AND $3 GROUP BY 1 ORDER BY n DESC LIMIT 8`, [ctx.office.id, start, end])).rows;
  const dropOff = (await ctx.db.query(`
    SELECT recruitment_stage AS stage, count(*)::int AS n FROM candidates
     WHERE office_id=$1 AND created_at BETWEEN $2 AND $3 AND last_activity_at < now() - interval '72 hours'
       AND recruitment_stage NOT IN ('joined','disqualified','withdrawn','not_interested')
     GROUP BY 1 ORDER BY n DESC`, [ctx.office.id, start, end])).rows;
  const channels = await channelPerformance(ctx, start, end);
  const campaigns = await campaignPerformance(ctx, start, end);
  // Priority: explicit interest, a pending interview, a request for a person, or exam intent — and not yet contacted by a manager.
  const priority = (await ctx.db.query(`
    SELECT c.id, c.candidate_code, c.full_name, c.work_type, c.recruitment_stage, c.lead_source, c.last_activity_at,
      (CASE WHEN c.interest_level='high' THEN 3 ELSE 0 END
       + CASE WHEN EXISTS (SELECT 1 FROM interviews i WHERE i.candidate_id=c.id AND i.status='requested') THEN 3 ELSE 0 END
       + CASE WHEN EXISTS (SELECT 1 FROM conversations cv WHERE cv.candidate_id=c.id AND cv.mode='human_requested') THEN 4 ELSE 0 END
       + CASE WHEN c.exam_intent='yes' THEN 2 ELSE 0 END
       + CASE WHEN c.phone IS NOT NULL OR c.email IS NOT NULL THEN 1 ELSE 0 END) AS score,
      NOT EXISTS (SELECT 1 FROM messages m JOIN conversations cv ON cv.id=m.conversation_id WHERE cv.candidate_id=c.id AND m.role='manager') AS not_contacted
      FROM candidates c
     WHERE c.office_id=$1 AND c.consent_status='granted'
       AND c.recruitment_stage NOT IN ('joined','disqualified','withdrawn','not_interested')
     ORDER BY score DESC, c.last_activity_at DESC LIMIT 10`, [ctx.office.id])).rows.filter((r: any) => r.score > 0);

  const suggestions: { vi: string; zh: string }[] = [];
  const best = channels.filter((c: any) => c.leads >= 3).sort((a: any, b: any) => (b.interviews / b.leads) - (a.interviews / a.leads))[0];
  if (best) suggestions.push({ vi: `Kênh "${best.source}" có tỷ lệ đặt phỏng vấn cao nhất — cân nhắc tăng nội dung trên kênh này.`, zh: `「${best.source}」的面談預約率最高——可考慮增加此渠道的內容。` });
  if (gaps.length) suggestions.push({ vi: `${gaps.length} câu hỏi chưa có tài liệu đã duyệt — bổ sung vào Knowledge để AI trả lời được.`, zh: `有 ${gaps.length} 個問題沒有已核准文件——請補充知識庫，讓 AI 能回答。` });
  if (dropOff[0]) suggestions.push({ vi: `Nhiều ứng viên dừng ở giai đoạn "${dropOff[0].stage}" — xem lại bước tiếp theo ở giai đoạn này.`, zh: `較多求職者停在「${dropOff[0].stage}」階段——建議檢視此階段的下一步。` });
  return { top_topics: topTopics, knowledge_gaps: gaps, concerns, drop_off: dropOff, channels, campaigns, priority, suggestions };
}
