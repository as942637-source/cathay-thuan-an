import { useState } from "react";
import { SOURCES, api, type Campaign } from "../api";
import { fmtDateTime, fmtNum, t, tv } from "../i18n";
import { Async, Card, CopyButton, Empty, Field, Icon, Modal, PageHeader, useAction, useApp, useLoad } from "../ui";

const linkFor = (base: string, c: Campaign) => `${base.replace(/\/$/, "")}/?source=${encodeURIComponent(c.channel)}&campaign=${encodeURIComponent(c.campaign_code)}`;

export function Campaigns() {
  const { isAdmin } = useApp();
  const s = useLoad(() => api.campaigns());
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("camp.title")}>
        {isAdmin && <button className="btn btn-primary" onClick={() => setCreating(true)}><Icon name="plus" className="h-4 w-4" />{t("create")}</button>}
      </PageHeader>
      <div className="flex flex-col gap-5">
        <Async s={s}>
          {(d) => d.campaigns.length === 0 ? <div className="card"><Empty icon="megaphone" /></div> : (
            <div className="card tbl-wrap fade-in">
              <table className="tbl">
                <thead><tr>
                  <th>{t("camp.name")}</th><th>{t("camp.channel")}</th><th>{t("status")}</th><th className="r">{t("camp.visits")}</th><th className="r">{t("camp.leads")}</th>
                  <th className="r">{t("camp.interviews")}</th><th className="r">{t("camp.joined")}</th><th className="r">{t("camp.budget")}</th><th className="r">{t("camp.cpl")}</th><th className="r">{t("camp.cpj")}</th><th>{t("camp.link")}</th>
                </tr></thead>
                <tbody>
                  {d.campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="min-w-[180px]"><div className="font-medium">{c.campaign_name}</div><div className="mono text-[11px] text-[var(--color-ink-3)]">{c.campaign_code}</div></td>
                      <td>{tv("src", c.channel)}</td>
                      <td>{isAdmin ? <StatusSelect c={c} onSaved={() => s.reload(true)} /> : <span className="chip">{c.status}</span>}</td>
                      <td className="r num text-[16px]">{fmtNum(c.visits)}</td>
                      <td className="r num text-[16px]">{fmtNum(c.leads)}</td>
                      <td className="r num text-[16px]">{fmtNum(c.interviews)}</td>
                      <td className="r num text-[16px]">{fmtNum(c.joined)}</td>
                      <td className="r">{fmtNum(c.budget_vnd)}</td>
                      <td className="r">{fmtNum(c.cost_per_lead_vnd)}</td>
                      <td className="r">{fmtNum(c.cost_per_join_vnd)}</td>
                      <td><div className="flex items-center gap-2"><code className="mono max-w-[220px] truncate text-[11px] text-[var(--color-ink-2)]" title={linkFor(d.base_url, c)}>{linkFor(d.base_url, c)}</code><CopyButton text={linkFor(d.base_url, c)} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
        {isAdmin && <Threads campaigns={s.data?.campaigns ?? []} />}
      </div>
      {isAdmin && <CreateCampaign open={creating} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); void s.reload(true); }} />}
    </>
  );
}

function StatusSelect({ c, onSaved }: { c: Campaign; onSaved: () => void }) {
  const { run, busy } = useAction();
  return (
    <select className="select select-sm w-auto" value={c.status} disabled={busy} aria-label={t("status")}
      onChange={async (e) => { const v = e.target.value; if (await run(() => api.patchCampaign(c.id, { status: v }), t("saved"))) onSaved(); }}>
      {["draft", "active", "paused", "ended"].map((x) => <option key={x} value={x}>{x}</option>)}
    </select>
  );
}

function CreateCampaign({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const { run, busy } = useAction();
  const [b, setB] = useState({ campaign_code: "", campaign_name: "", channel: "facebook", campaign_type: "organic", start_date: "", end_date: "", status: "active", budget_vnd: "0", landing_path: "/" });
  const set = (k: keyof typeof b) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setB({ ...b, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title={t("camp.title")}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => api.createCampaign({ ...b, budget_vnd: Number(b.budget_vnd) || 0, start_date: b.start_date || null, end_date: b.end_date || null }), t("saved"));
        if (r) onSaved();
      }}>
        <Field label={t("camp.code")}><input className="input mono" required pattern="[a-z0-9][a-z0-9\-_]{1,60}" placeholder="fb-thuanan-2026" value={b.campaign_code} onChange={set("campaign_code")} /></Field>
        <Field label={t("camp.name")}><input className="input" required value={b.campaign_name} onChange={set("campaign_name")} /></Field>
        <Field label={t("camp.channel")}><select className="select" value={b.channel} onChange={set("channel")}>{SOURCES.map((x) => <option key={x} value={x}>{tv("src", x)}</option>)}</select></Field>
        <Field label={t("camp.type")}><select className="select" value={b.campaign_type} onChange={set("campaign_type")}>{["organic", "paid_ads", "qr_code", "referral", "event"].map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label={t("camp.start")}><input className="input" type="date" value={b.start_date} onChange={set("start_date")} /></Field>
        <Field label={t("camp.end")}><input className="input" type="date" value={b.end_date} onChange={set("end_date")} /></Field>
        <Field label={t("camp.budget")}><input className="input" type="number" min={0} step={1000} value={b.budget_vnd} onChange={set("budget_vnd")} /></Field>
        <Field label={t("f.landing")}><input className="input mono" value={b.landing_path} onChange={set("landing_path")} /></Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
          <button className="btn btn-primary" disabled={busy}>{t("create")}</button>
        </div>
      </form>
    </Modal>
  );
}

function Threads({ campaigns }: { campaigns: Campaign[] }) {
  const s = useLoad(() => api.content());
  const { run, busy } = useAction();
  const [text, setText] = useState("");
  const [cid, setCid] = useState("");
  const post = async (publish: boolean) => {
    const r = await run(() => api.createPost({ text, campaign_id: cid || null, publish }));
    if (r) { setText(""); void s.reload(true); }
  };
  return (
    <Card title={t("camp.threads")} actions={s.data && (
      <span className={`chip chip-dot ${s.data.threads.mode === "live" ? "chip-ok" : s.data.threads.mode === "sandbox" ? "chip-gold" : "chip-outline"}`}>{tv("mode", s.data.threads.mode)}</span>
    )}>
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[12.5px] text-[var(--color-ink-2)]">{t("camp.threadsHint")}</p>
          {s.data && !s.data.threads.configured && (
            <div className="banner banner-warn text-[12.5px]"><Icon name="alert" /><span>{t("set.missing")}: <span className="mono">{s.data.threads.missing.join(", ")}</span></span></div>
          )}
          <textarea className="textarea" rows={5} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label={t("camp.threads")} />
          <div className="flex flex-wrap items-center gap-2">
            <select className="select w-auto" value={cid} onChange={(e) => setCid(e.target.value)} aria-label={t("f.campaign")}>
              <option value="">{t("f.campaign")}: —</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.campaign_name}</option>)}
            </select>
            <span className="ml-auto text-[11.5px] text-[var(--color-ink-3)]">{text.length}/500</span>
            <button className="btn" disabled={busy || !text.trim()} onClick={() => post(false)}>{t("camp.draft")}</button>
            <button className="btn btn-gold" disabled={busy || !text.trim()} onClick={() => post(true)}>{t("camp.publish")}</button>
          </div>
        </div>
        <div className="min-w-0">
          <Async s={s} rows={3}>
            {(d) => d.posts.length === 0 ? <Empty /> : (
              <ul className="m-0 flex max-h-[360px] list-none flex-col gap-2 overflow-y-auto p-0">
                {d.posts.map((p) => (
                  <li key={p.id} className="rounded-[10px] border border-[var(--color-line)] p-3">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className={`chip ${p.status === "published" ? "chip-ok" : p.status === "mock" ? "chip-gold" : p.status === "failed" ? "chip-danger" : ""}`}>{tv("post", p.status)}</span>
                      <span className="text-[11px] text-[var(--color-ink-3)]">{fmtDateTime(p.created_at)}</span>
                    </div>
                    <p className="m-0 line-clamp-3 whitespace-pre-wrap text-[13px]">{p.text}</p>
                    {p.error && <p className="mb-0 mt-1 text-[11.5px] text-[var(--color-danger)]">{p.error}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Async>
        </div>
      </div>
    </Card>
  );
}
