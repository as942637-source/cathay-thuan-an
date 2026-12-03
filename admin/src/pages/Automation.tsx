import { useState } from "react";
import { api, type Rule } from "../api";
import { fmtDateTime, t, tv } from "../i18n";
import { Async, Card, Empty, Icon, PageHeader, Switch, useAction, useApp, useLoad, useToast } from "../ui";

export function Automation() {
  const s = useLoad(() => api.automation());
  const { run, busy } = useAction();
  const toast = useToast();
  return (
    <>
      <PageHeader eyebrow={t("auto.note")} title={t("auto.title")}>
        <button className="btn btn-gold" disabled={busy} onClick={async () => {
          const r = await run(() => api.runFollowUp());
          if (r) { toast(`${t("auto.created")}: ${r.created}`); void s.reload(true); }
        }}><Icon name="play" className="h-4 w-4" />{t("auto.runNow")}</button>
      </PageHeader>
      <Async s={s} rows={7}>
        {(d) => (
          <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
            <div className="flex flex-col gap-3">
              {d.rules.map((r) => <RuleCard key={r.rule_key} r={r} onSaved={() => s.reload(true)} />)}
            </div>
            <Card title={t("auto.log")} pad={false} className="xl:self-start">
              {d.runs.length === 0 ? <Empty /> : (
                <ul className="m-0 max-h-[720px] list-none overflow-y-auto p-0">
                  {d.runs.map((x, i) => (
                    <li key={i} className="border-b border-[var(--color-line)] px-[22px] py-2.5 text-[12.5px] last:border-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="mono text-[11px]">{x.rule_key}</span>
                        <span className={`chip ${x.status === "done" ? "chip-ok" : x.status === "failed" ? "chip-danger" : ""}`}>{tv("run", x.status)}</span>
                        {x.candidate_code && <span className="mono text-[11px] text-[var(--color-ink-3)]">{x.candidate_code}</span>}
                        <span className="ml-auto text-[11px] text-[var(--color-ink-3)]">{fmtDateTime(x.created_at)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </Async>
    </>
  );
}

function RuleCard({ r, onSaved }: { r: Rule; onSaved: () => void }) {
  const { lang } = useApp();
  const { run, busy } = useAction();
  const [idle, setIdle] = useState(String(r.config.idle_hours ?? ""));
  const notifyOn = r.config.notify !== false;
  const patch = async (b: { enabled?: boolean; config?: Record<string, unknown> }) => { if (await run(() => api.patchRule(r.rule_key, b), t("saved"))) onSaved(); };
  return (
    <section className={`card card-pad transition-opacity duration-200 ${r.enabled ? "" : "opacity-70"}`} aria-label={r.rule_key}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="mono text-[10.5px] tracking-wider text-[var(--color-gold-deep)]">{r.rule_key}</div>
          <h3 className="font-display mt-1 text-[20px] font-semibold leading-tight text-[var(--color-emerald-900)]">{r.def?.title[lang] ?? r.rule_key}</h3>
          {r.def && (
            <ol className="m-0 mt-3 flex list-none flex-wrap items-center gap-1.5 p-0 text-[12.5px]">
              {r.def.steps[lang].split("→").map((step, i, arr) => (
                <li key={i} className="flex items-center gap-1.5">
                  <span className="rounded-[7px] border border-[var(--color-line)] bg-[var(--color-ivory)] px-2 py-1">{step.trim()}</span>
                  {i < arr.length - 1 && <Icon name="arrow" className="h-3 w-3 text-[var(--color-gold-deep)]" />}
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          <Switch checked={r.enabled} disabled={busy} label={r.rule_key} onChange={(v) => patch({ enabled: v })} />
          <span className="text-[11px] text-[var(--color-ink-3)]">{r.enabled ? t("auto.enabled") : t("auto.disabled")}</span>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-5 border-t border-[var(--color-line)] pt-3">
        <label className="check"><input type="checkbox" disabled={busy} checked={notifyOn} onChange={(e) => patch({ config: { ...r.config, notify: e.target.checked } })} />{t("auto.notify")}</label>
        {"idle_hours" in r.config && (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); void patch({ config: { ...r.config, idle_hours: Number(idle) || 48 } }); }}>
            <label className="text-[12.5px] text-[var(--color-ink-2)]" htmlFor={`idle-${r.rule_key}`}>{t("auto.idle")}</label>
            <input id={`idle-${r.rule_key}`} className="input h-[30px] w-[80px]" type="number" min={1} max={720} value={idle} onChange={(e) => setIdle(e.target.value)} />
            <button className="btn btn-sm" disabled={busy || idle === String(r.config.idle_hours)}>{t("save")}</button>
          </form>
        )}
      </div>
    </section>
  );
}
