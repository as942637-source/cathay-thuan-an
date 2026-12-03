import { config } from "../lib/config.js";
import { audit, type Ctx } from "./core.js";
import { runFollowUpRule } from "./automation.js";

/**
 * Data retention (Law 91/2025 — keep recruitment data only as long as needed):
 *  - leads that never consented: deleted after 30 days;
 *  - candidates who withdrew consent: deleted after 30 days (time to handle any open request);
 *  - inactive candidates not hired and without talent-pool consent: deleted after RETENTION_DAYS;
 *  - joined candidates are kept (they become staff records handled by the company's HR process).
 */
export async function runRetention(ctx: Ctx) {
  const del = async (where: string, params: unknown[], reason: string) => {
    const rows = (await ctx.db.query<{ id: string; candidate_code: string }>(
      `DELETE FROM candidates WHERE office_id=$1 AND ${where} RETURNING id, candidate_code`, [ctx.office.id, ...params])).rows;
    for (const r of rows) await audit(ctx.db, { officeId: ctx.office.id, candidateId: r.id, action: "candidate_deleted", actor: "system", details: { candidate_code: r.candidate_code, reason } });
    return rows.length;
  };
  const noConsent = await del(`consent_status='none' AND last_activity_at < now() - interval '30 days'`, [], "retention: no consent after 30 days");
  const withdrawn = await del(`consent_status='withdrawn' AND updated_at < now() - interval '30 days'`, [], "retention: consent withdrawn");
  const expired = await del(
    `recruitment_stage <> 'joined' AND last_activity_at < now() - make_interval(days => $2::int)
     AND NOT EXISTS (SELECT 1 FROM consent_records r WHERE r.candidate_id=candidates.id AND r.consent_type='talent_pool_retention' AND r.withdrawal_timestamp IS NULL)`,
    [config.retentionDays], `retention: inactive > ${config.retentionDays} days`);
  await ctx.db.query(`DELETE FROM channel_events WHERE received_at < now() - interval '30 days'`);
  await ctx.db.query(`DELETE FROM admin_sessions WHERE expires_at < now()`);
  return { noConsent, withdrawn, expired };
}

export async function tick(ctx: Ctx) {
  const followUps = await runFollowUpRule(ctx);
  const retention = await runRetention(ctx);
  return { followUps, retention, at: new Date().toISOString() };
}
