import { useState } from "react";
import { api } from "../api";
import { fmtDateTime, t, tv } from "../i18n";
import { Async, Card, Empty, Field, Icon, Modal, PageHeader, useAction, useApp, useLoad } from "../ui";

type S = Awaited<ReturnType<typeof api.settings>>;

export function Settings() {
  const s = useLoad(() => api.settings());
  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("nav.settings")} />
      <Async s={s} rows={8}>
        {(d) => (
          <div className="flex flex-col gap-5 fade-in">
            <div className="grid gap-5 lg:grid-cols-3">
              <Card title={t("set.ai")}>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
                  <dt className="text-[var(--color-ink-3)]">Mode</dt>
                  <dd className="m-0">{d.ai.mode === "mock" ? <span className="chip chip-warn chip-dot">{t("ai.mock")}</span> : <span className="chip chip-ok chip-dot">{t("ai.claude")}</span>}</dd>
                  <dt className="text-[var(--color-ink-3)]">{t("set.model")}</dt><dd className="m-0 mono">{d.ai.model ?? "—"}</dd>
                  <dt className="text-[var(--color-ink-3)]">Effort</dt><dd className="m-0 mono">{d.ai.effort}</dd>
                  <dt className="text-[var(--color-ink-3)]">API key</dt><dd className="m-0">{d.ai.key_configured ? <span className="chip chip-ok">✓</span> : <span className="chip chip-outline mono">ANTHROPIC_API_KEY</span>}</dd>
                </dl>
              </Card>
              <Card title={t("set.db")}>
                <div className="num text-[30px] text-[var(--color-emerald-900)]">{d.database.driver}</div>
                <p className="mb-0 mt-1 text-[12px] text-[var(--color-ink-3)]">{d.office.name}</p>
              </Card>
              <Card title={t("set.privacy")}>
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
                  <dt className="text-[var(--color-ink-3)]">{t("set.retention")}</dt><dd className="m-0 num text-[18px]">{d.privacy.retention_days}</dd>
                  <dt className="text-[var(--color-ink-3)]">{t("set.consentVersion")}</dt><dd className="m-0 mono">{d.privacy.consent_text_version}</dd>
                </dl>
              </Card>
            </div>

            <section aria-labelledby="ch-h">
              <h2 id="ch-h" className="card-title mb-3">{t("set.channels")}</h2>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {d.channels.map((c) => (
                  <div key={c.channel} className="card card-pad min-w-0 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-[20px] font-semibold">{tv("src", c.channel)}</span>
                      <span className={`chip chip-dot ${c.mode === "live" ? "chip-ok" : c.mode === "sandbox" ? "chip-gold" : "chip-outline"}`}>{tv("mode", c.mode)}</span>
                    </div>
                    {c.missing.length > 0 && (
                      <div className="mt-3"><div className="eyebrow mb-1">{t("set.missing")}</div>
                        <ul className="m-0 flex list-none flex-col gap-1 p-0">{c.missing.map((m) => <li key={m} className="mono text-[11px] text-[var(--color-danger)]">{m}</li>)}</ul></div>
                    )}
                    {c.notes.length > 0 && <ul className="mb-0 mt-3 flex flex-col gap-1 pl-4 text-[11.5px] text-[var(--color-ink-2)]">{c.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
                  </div>
                ))}
              </div>
            </section>

            <div className="grid gap-5 xl:grid-cols-2">
              <InterviewSettings d={d} onSaved={() => s.reload(true)} />
              <MyZalo />
            </div>
            <Users d={d} onSaved={() => s.reload(true)} />
            <Audit />
          </div>
        )}
      </Async>
    </>
  );
}

function InterviewSettings({ d, onSaved }: { d: S; onSaved: () => void }) {
  const { run, busy } = useAction();
  const [wd, setWd] = useState<number[]>(d.interview.weekdays);
  const [times, setTimes] = useState(d.interview.times.join(", "));
  const [ahead, setAhead] = useState(String(d.interview.daysAhead));
  const [loc, setLoc] = useState(d.interview.location);
  return (
    <Card title={t("set.interview")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => {
        e.preventDefault();
        const body = { weekdays: [...wd].sort(), times: times.split(",").map((x) => x.trim()).filter(Boolean), daysAhead: Number(ahead), location: loc };
        if (await run(() => api.putInterviewSettings(body), t("saved"))) onSaved();
      }}>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1.5 text-[11.5px] font-medium text-[var(--color-ink-2)]">{t("set.weekdays")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <button type="button" key={n} aria-pressed={wd.includes(n)} onClick={() => setWd(wd.includes(n) ? wd.filter((x) => x !== n) : [...wd, n])}
                className={`btn btn-sm min-w-[42px] ${wd.includes(n) ? "btn-primary" : ""}`}>{t(`wd.${n}`)}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
          <Field label={t("set.times")}><input className="input mono" pattern="(\d{2}:\d{2})(\s*,\s*\d{2}:\d{2})*" value={times} onChange={(e) => setTimes(e.target.value)} /></Field>
          <Field label={t("set.daysAhead")}><input className="input" type="number" min={1} max={90} value={ahead} onChange={(e) => setAhead(e.target.value)} /></Field>
        </div>
        {(["vi", "zh", "en"] as const).map((l) => (
          <Field key={l} label={`${t("set.location")} (${l})`}><input className="input" value={loc[l]} onChange={(e) => setLoc({ ...loc, [l]: e.target.value })} /></Field>
        ))}
        <div className="flex justify-end"><button className="btn btn-primary" disabled={busy || wd.length === 0}>{t("save")}</button></div>
      </form>
    </Card>
  );
}

function MyZalo() {
  const { me } = useApp();
  const { run, busy } = useAction();
  const [v, setV] = useState(me.user.zalo_user_id ?? "");
  return (
    <Card title={t("set.myZalo")} className="xl:self-start">
      <form className="flex flex-col gap-3" onSubmit={async (e) => { e.preventDefault(); await run(() => api.patchMe({ zalo_user_id: v.trim() || null }), t("saved")); }}>
        <p className="m-0 text-[12.5px] leading-relaxed text-[var(--color-ink-2)]">{t("set.myZaloHint")}</p>
        <div className="flex gap-2">
          <input className="input mono" value={v} onChange={(e) => setV(e.target.value)} aria-label={t("set.myZalo")} placeholder="e.g. 1234567890123456789" />
          <button className="btn btn-primary" disabled={busy}>{t("save")}</button>
        </div>
      </form>
    </Card>
  );
}

function Users({ d, onSaved }: { d: S; onSaved: () => void }) {
  const { me } = useApp();
  const { run, busy } = useAction();
  const [adding, setAdding] = useState(false);
  const [b, setB] = useState({ email: "", display_name: "", password: "", role: "office_staff" });
  return (
    <Card title={t("set.users")} pad={false} actions={<button className="btn btn-sm" onClick={() => setAdding(true)}><Icon name="plus" className="h-3.5 w-3.5" />{t("set.addUser")}</button>}>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th>{t("name")}</th><th>Email</th><th>{t("set.role")}</th><th>{t("status")}</th><th>{t("set.lastLogin")}</th><th></th></tr></thead>
        <tbody>{d.users.map((u) => (
          <tr key={u.id}>
            <td className="font-medium">{u.display_name}</td><td className="mono">{u.email}</td>
            <td>{tv("r", u.role)}</td>
            <td>{u.active ? <span className="chip chip-ok chip-dot">{t("set.active")}</span> : <span className="chip chip-outline">{t("set.deactivate")}</span>}</td>
            <td className="text-[12px] text-[var(--color-ink-2)]">{fmtDateTime(u.last_login_at)}</td>
            <td className="r">{u.id !== me.user.id && (
              <button className={`btn btn-sm ${u.active ? "btn-danger" : ""}`} disabled={busy} onClick={async () => { if (await run(() => api.patchUser(u.id, { active: !u.active }), t("saved"))) onSaved(); }}>
                {u.active ? t("set.deactivate") : t("set.activate")}
              </button>
            )}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <Modal open={adding} onClose={() => setAdding(false)} title={t("set.addUser")}>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
          e.preventDefault();
          if (await run(() => api.createUser(b), t("saved"))) { setAdding(false); setB({ email: "", display_name: "", password: "", role: "office_staff" }); onSaved(); }
        }}>
          <Field label={t("name")}><input className="input" required value={b.display_name} onChange={(e) => setB({ ...b, display_name: e.target.value })} /></Field>
          <Field label="Email"><input className="input" type="email" required value={b.email} onChange={(e) => setB({ ...b, email: e.target.value })} /></Field>
          <Field label={t("set.password")}><input className="input" type="password" required minLength={10} autoComplete="new-password" value={b.password} onChange={(e) => setB({ ...b, password: e.target.value })} /></Field>
          <Field label={t("set.role")}><select className="select" value={b.role} onChange={(e) => setB({ ...b, role: e.target.value })}>{["office_staff", "super_admin"].map((r) => <option key={r} value={r}>{tv("r", r)}</option>)}</select></Field>
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn" onClick={() => setAdding(false)}>{t("cancel")}</button><button className="btn btn-primary" disabled={busy}>{t("create")}</button></div>
        </form>
      </Modal>
    </Card>
  );
}

function Audit() {
  const s = useLoad(() => api.audit());
  return (
    <Card title={t("set.audit")} pad={false}>
      <Async s={s}>
        {(d) => d.logs.length === 0 ? <Empty /> : (
          <div className="tbl-wrap max-h-[460px] overflow-y-auto"><table className="tbl">
            <thead><tr><th>{t("date")}</th><th>{t("actions")}</th><th>Actor</th><th>{t("cand.code")}</th><th>Details</th></tr></thead>
            <tbody>{d.logs.slice(0, 150).map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap text-[12px]">{fmtDateTime(l.created_at)}</td>
                <td className="mono">{l.action}</td>
                <td className="text-[12px]">{l.actor_name ?? l.actor}</td>
                <td className="mono">{l.candidate_code ?? ""}</td>
                <td className="mono max-w-[360px] truncate text-[11px] text-[var(--color-ink-3)]" title={JSON.stringify(l.details)}>{JSON.stringify(l.details)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Async>
    </Card>
  );
}
