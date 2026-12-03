import { useState } from "react";
import { api } from "../api";
import { FunnelBars, MiniBars, TrendChart, fillDays, pct } from "../charts";
import { fmtNum, t, tv } from "../i18n";
import { A, Async, Card, Empty, Icon, PageHeader, Seg, StageChip, displayName, useApp, useLoad } from "../ui";

type Period = "day" | "week" | "month";

export function Analytics() {
  const { lang } = useApp();
  const [period, setPeriod] = useState<Period>("month");
  const a = useLoad(() => api.analytics(period), [period]);
  const ins = useLoad(() => api.insights(period), [period]);
  const days = period === "day" ? 2 : period === "week" ? 7 : 30;

  return (
    <>
      <PageHeader eyebrow={t("liveData")} title={t("nav.analytics")}>
        <Seg label={t("an.period")} value={period} onChange={setPeriod} options={[{ v: "day", l: t("an.day") }, { v: "week", l: t("an.week") }, { v: "month", l: t("an.month") }]} />
        <div className="flex items-center gap-1">
          <span className="mr-1 text-[12px] text-[var(--color-ink-3)]">{t("an.csv")}</span>
          {(["day", "week", "month"] as const).map((p) => (
            <a key={p} className="btn btn-sm" href={`/api/admin/reports/${p}.csv`} download><Icon name="download" className="h-3.5 w-3.5" />{t(`an.${p}`)}</a>
          ))}
        </div>
      </PageHeader>

      <Async s={a} rows={6}>
        {(d) => (
          <div className="flex flex-col gap-5 fade-in">
            <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
              <Card title={t("an.funnel")}><FunnelBars steps={d.funnel.steps} /></Card>
              <Card title={t("an.rates")}>
                <ul className="m-0 grid list-none grid-cols-2 gap-x-5 gap-y-5 p-0">
                  {Object.entries(d.funnel.rates).map(([k, v]) => (
                    <li key={k}><div className="num text-[34px] leading-none text-[var(--color-emerald-900)]">{pct(v)}</div><div className="mt-1.5 text-[12px] text-[var(--color-ink-2)]">{t(`rate.${k}`)}</div></li>
                  ))}
                  <li><div className="num text-[34px] leading-none text-[var(--color-gold-deep)]">{fmtNum(d.funnel.work_type.full_time)} / {fmtNum(d.funnel.work_type.part_time)}</div>
                    <div className="mt-1.5 text-[12px] text-[var(--color-ink-2)]">{t("wt.full_time")} / {t("wt.part_time")}</div></li>
                </ul>
              </Card>
            </div>
            <Card title={t("an.trend")}><TrendChart data={fillDays(d.series, days)} width={1240} height={240} /></Card>
            <div className="grid gap-5 2xl:grid-cols-2">
              <Card title={t("an.channels")} pad={false}>
                {d.channels.length === 0 ? <Empty /> : (
                  <div className="tbl-wrap"><table className="tbl">
                    <thead><tr><th>{t("camp.channel")}</th><th className="r">{t("ch.visits")}</th><th className="r">{t("ch.leads")}</th><th className="r">{t("ch.qualified")}</th><th className="r">{t("ch.interviews")}</th><th className="r">{t("ch.joined")}</th></tr></thead>
                    <tbody>{d.channels.map((c) => (
                      <tr key={c.source}><td>{tv("src", c.source)}</td><td className="r num text-[16px]">{c.visits}</td><td className="r num text-[16px]">{c.leads}</td><td className="r num text-[16px]">{c.qualified_conversations}</td><td className="r num text-[16px]">{c.interviews}</td><td className="r num text-[16px]">{c.joined}</td></tr>
                    ))}</tbody>
                  </table></div>
                )}
              </Card>
              <Card title={t("an.campaigns")} pad={false}>
                {d.campaigns.length === 0 ? <Empty /> : (
                  <div className="tbl-wrap"><table className="tbl">
                    <thead><tr><th>{t("camp.name")}</th><th className="r">{t("ch.visits")}</th><th className="r">{t("ch.leads")}</th><th className="r">{t("ch.interviews")}</th><th className="r">{t("ch.joined")}</th><th className="r">{t("camp.cpl")}</th></tr></thead>
                    <tbody>{d.campaigns.map((c) => (
                      <tr key={c.id}><td>{c.campaign_name}<div className="mono text-[11px] text-[var(--color-ink-3)]">{c.campaign_code}</div></td><td className="r num text-[16px]">{c.visits}</td><td className="r num text-[16px]">{c.leads}</td><td className="r num text-[16px]">{c.interviews}</td><td className="r num text-[16px]">{c.joined}</td><td className="r">{fmtNum(c.cost_per_lead_vnd)}</td></tr>
                    ))}</tbody>
                  </table></div>
                )}
              </Card>
            </div>
          </div>
        )}
      </Async>

      <h2 className="font-display mb-1 mt-10 text-[28px] font-semibold text-[var(--color-emerald-900)]">{t("an.insights")}</h2>
      <p className="mb-5 mt-0 text-[12.5px] text-[var(--color-ink-3)]">{t("an.advisory")}</p>
      <Async s={ins} rows={4}>
        {(d) => (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 fade-in">
            <Card title={t("an.suggestions")} className="md:col-span-2 xl:col-span-3">
              {d.suggestions.length === 0 ? <Empty /> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {d.suggestions.map((s, i) => <li key={i} className="flex gap-3 text-[13.5px]"><span className="font-display text-[20px] leading-none text-[var(--color-gold-deep)]">{i + 1}</span>{s[lang]}</li>)}
                </ul>
              )}
            </Card>
            <Card title={t("an.priority")} className="xl:row-span-2" pad={false}>
              {d.priority.length === 0 ? <Empty /> : (
                <ul className="m-0 list-none p-0">
                  {d.priority.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 border-b border-[var(--color-line)] px-[22px] py-3 last:border-0">
                      <span className="num grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--color-gold-soft)] text-[16px] text-[#7a5a22]">{p.score}</span>
                      <div className="min-w-0 flex-1">
                        <A to={`/candidates/${p.id}`} className="font-medium hover:underline">{displayName(p.full_name)}</A>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5"><span className="mono text-[11px] text-[var(--color-ink-3)]">{p.candidate_code}</span><StageChip stage={p.recruitment_stage} /></div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title={t("an.topTopics")}>{d.top_topics.length ? <MiniBars rows={d.top_topics.map((x) => ({ label: x.title, n: x.times_used }))} /> : <Empty />}</Card>
            <Card title={t("an.concerns")}>{d.concerns.length ? <MiniBars rows={d.concerns.map((x) => ({ label: x.concern, n: x.n }))} /> : <Empty />}</Card>
            <Card title={t("an.dropoff")}>{d.drop_off.length ? <MiniBars rows={d.drop_off.map((x) => ({ label: tv("stage", x.stage), n: x.n }))} /> : <Empty />}</Card>
            <Card title={t("an.gaps")}>
              {d.knowledge_gaps.length === 0 ? <Empty /> : (
                <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px]">
                  {d.knowledge_gaps.map((g, i) => <li key={i} className="border-l-2 border-[var(--color-gold)] pl-3">“{g.question}”</li>)}
                </ul>
              )}
              <A to="/knowledge" className="btn btn-sm mt-4">{t("nav.knowledge")}<Icon name="arrow" className="h-3.5 w-3.5" /></A>
            </Card>
          </div>
        )}
      </Async>
    </>
  );
}
