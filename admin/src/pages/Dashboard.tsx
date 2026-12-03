import { api } from "../api";
import { FunnelBars, TrendChart, fillDays } from "../charts";
import { fmtDateTime, fmtNum, fmtToday, t } from "../i18n";
import { A, Async, Card, Empty, Icon, PageHeader, ZaloChip, useAction, useApp, useLoad } from "../ui";

export function Dashboard() {
  const { me, refreshBadges } = useApp();
  const s = useLoad(() => api.overview());
  const { run, busy } = useAction();
  const today = fmtToday();

  return (
    <>
      <PageHeader eyebrow={`${t("office")} · ${today}`} title={`${t("dash.greeting")}, ${me.user.display_name.split(" ")[0]}`}>
        {me.aiMode === "mock" && <span className="chip chip-warn chip-dot sm:hidden">{t("ai.mock")}</span>}
      </PageHeader>
      <Async s={s} rows={6}>
        {(d) => {
          const k = d.kpi;
          return (
            <div className="flex flex-col gap-5 fade-in">
              {(k.waiting_human > 0 || k.pending_interviews > 0) && (
                <div className="flex flex-wrap gap-2" role="list" aria-label="Alerts">
                  {k.waiting_human > 0 && (
                    <A to="/conversations?mode=human_requested" role="listitem" className="banner banner-danger flex-1 items-center no-underline" style={{ minWidth: 260 }}>
                      <Icon name="hand" /><span><b className="num text-[20px]">{k.waiting_human}</b> {t("kpi.waiting_human")}</span><Icon name="arrow" className="ml-auto h-4 w-4" />
                    </A>
                  )}
                  {k.pending_interviews > 0 && (
                    <A to="/interviews" role="listitem" className="banner banner-warn flex-1 items-center no-underline" style={{ minWidth: 260 }}>
                      <Icon name="calendar" /><span><b className="num text-[20px]">{k.pending_interviews}</b> {t("kpi.pending_interviews")}</span><Icon name="arrow" className="ml-auto h-4 w-4" />
                    </A>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
                <div className="card kpi kpi-hero col-span-2 md:row-span-2">
                  <div className="eyebrow">{t("kpi.total_leads")}</div>
                  <div className="v mt-3">{fmtNum(k.total_leads)}</div>
                  <div className="l">+{fmtNum(k.new_today)} {t("kpi.new_today").toLowerCase()}</div>
                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[rgba(201,169,110,.3)] pt-4">
                    <div><div className="num text-[26px] text-white">{fmtNum(k.full_time)}</div><div className="l">{t("kpi.full_time")}</div></div>
                    <div><div className="num text-[26px] text-white">{fmtNum(k.part_time)}</div><div className="l">{t("kpi.part_time")}</div></div>
                  </div>
                </div>
                {(["new_today", "interested", "interview_scheduled", "exam_preparation", "joined", "active_conversations", "waiting_human", "pending_interviews"] as const).map((key) => (
                  <div key={key} className="card kpi">
                    <div className="v" style={key === "waiting_human" && k[key] > 0 ? { color: "var(--color-danger)" } : undefined}>{fmtNum(k[key])}</div>
                    <div className="l">{key === "waiting_human" ? t("mode.human_requested") : key === "pending_interviews" ? t("int.requested") : t(`kpi.${key}`)}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
                <Card title={t("dash.trend")}>
                  <TrendChart data={fillDays(d.series, 14)} />
                </Card>
                <Card title={t("dash.funnel")} actions={d.funnel && <A to="/analytics" className="btn btn-sm">{t("nav.analytics")}</A>}>
                  {d.funnel ? <FunnelBars steps={d.funnel.steps} compact /> : <Empty text="—" icon="chart" />}
                </Card>
              </div>

              <Card
                title={<div className="flex items-center gap-3"><h2 className="card-title">{t("dash.notifications")}</h2>
                  {k.unread_notifications > 0 && <span className="chip chip-gold">{k.unread_notifications} {t("dash.unread")}</span>}</div>}
                actions={<button className="btn btn-sm" disabled={busy || !k.unread_notifications} onClick={async () => {
                  await run(() => api.markAllRead(), t("saved")); await s.reload(true); refreshBadges();
                }}><Icon name="check" className="h-3.5 w-3.5" />{t("dash.markRead")}</button>}
                pad={false}>
                {d.notifications.length === 0 ? <Empty text={t("dash.noNotif")} icon="bell" /> : (
                  <ul className="m-0 list-none p-0">
                    {d.notifications.map((n) => (
                      <li key={n.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[var(--color-line)] px-[22px] py-3 last:border-0">
                        <span className={`h-2 w-2 flex-none rounded-full ${n.read_at ? "bg-[var(--color-line-2)]" : "bg-[var(--color-gold-deep)]"}`} aria-label={n.read_at ? "" : t("dash.unread")} />
                        <span className="min-w-0 flex-1">
                          <span className="font-medium">{t(`nt.${n.type}`)}</span>
                          {n.candidate_code && <> · {n.candidate_id ? <A to={`/candidates/${n.candidate_id}`} className="link mono">{n.candidate_code}</A> : <span className="mono">{n.candidate_code}</span>}</>}
                          <span className="ml-2 text-[12px] text-[var(--color-ink-3)]">{fmtDateTime(n.created_at)}</span>
                        </span>
                        <ZaloChip status={n.zalo_status} error={n.zalo_error} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          );
        }}
      </Async>
    </>
  );
}
