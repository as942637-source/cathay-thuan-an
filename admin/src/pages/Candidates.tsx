import { useMemo, useState } from "react";
import { ALL_STAGES, MAIN_STAGES, SIDE_STAGES, SOURCES, WORK_TYPES, api, type CandidateRow } from "../api";
import { fmtDateTime, t, tv } from "../i18n";
import { navigate } from "../router";
import { A, Async, ConsentChip, Empty, Field, Icon, Modal, ModeChip, PageHeader, Seg, StageChip, displayName, useAction, useLoad } from "../ui";

export function Candidates() {
  const params = new URLSearchParams(location.search);
  const [view, setView] = useState<"kanban" | "list">((localStorage.getItem("cca-cand-view") as "list") || "kanban");
  const [f, setF] = useState({ stage: params.get("stage") ?? "", work_type: "", source: "", q: "" });
  const [q, setQ] = useState("");
  const s = useLoad(() => api.candidates(f), [f.stage, f.work_type, f.source, f.q]);
  const [adding, setAdding] = useState(false);

  const switchView = (v: "kanban" | "list") => { setView(v); localStorage.setItem("cca-cand-view", v); };

  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("nav.candidates")}>
        <Seg label="View" value={view} onChange={switchView} options={[{ v: "kanban", l: t("cand.kanban") }, { v: "list", l: t("cand.list") }]} />
        <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" className="h-4 w-4" />{t("cand.add")}</button>
      </PageHeader>

      <form className="card card-pad mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]" onSubmit={(e) => { e.preventDefault(); setF((x) => ({ ...x, q })); }} role="search">
        <Field label={t("search")}>
          <div className="flex gap-2">
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("cand.searchPh")} aria-label={t("search")} />
            <button className="btn" aria-label={t("search")}><Icon name="search" className="h-4 w-4" /></button>
          </div>
        </Field>
        {view === "list" && (
          <Field label={t("cand.filterStage")}>
            <select className="select" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>
              <option value="">{t("all")}</option>{ALL_STAGES.map((x) => <option key={x} value={x}>{tv("stage", x)}</option>)}
            </select>
          </Field>
        )}
        <Field label={t("cand.filterWork")}>
          <select className="select" value={f.work_type} onChange={(e) => setF({ ...f, work_type: e.target.value })}>
            <option value="">{t("all")}</option>{WORK_TYPES.map((x) => <option key={x} value={x}>{tv("wt", x)}</option>)}
          </select>
        </Field>
        <Field label={t("cand.filterSource")}>
          <select className="select" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })}>
            <option value="">{t("all")}</option>{SOURCES.map((x) => <option key={x} value={x}>{tv("src", x)}</option>)}
          </select>
        </Field>
      </form>

      <Async s={s} rows={5}>
        {(d) => view === "kanban"
          ? <Kanban rows={f.stage ? d.candidates : d.candidates} onChanged={() => s.reload(true)} setRows={(rows) => s.setData({ ...d, candidates: rows })} />
          : <ListView rows={d.candidates} />}
      </Async>

      <AddCandidate open={adding} onClose={() => setAdding(false)} />
    </>
  );
}

function CardBody({ c }: { c: CandidateRow }) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="mono text-[11px] text-[var(--color-ink-3)]">{c.candidate_code}</span>
        {c.conversation_mode && c.conversation_mode !== "ai" && <span className="chip chip-danger h-[19px] text-[10.5px]">{t("cand.handoff")}</span>}
      </div>
      <A to={`/candidates/${c.id}`} className="mt-1 block truncate text-[14px] font-medium hover:underline" draggable={false}>{displayName(c.full_name)}</A>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className="chip h-[20px] text-[10.5px]">{tv("wt", c.work_type)}</span>
        <span className="chip chip-outline h-[20px] text-[10.5px]">{tv("src", c.lead_source)}</span>
        {c.consent_status !== "granted" && <ConsentChip status={c.consent_status} />}
      </div>
    </>
  );
}

function Kanban({ rows, onChanged, setRows }: { rows: CandidateRow[]; onChanged: () => void; setRows: (r: CandidateRow[]) => void }) {
  const { run } = useAction();
  const [over, setOver] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const byStage = useMemo(() => {
    const m: Record<string, CandidateRow[]> = {};
    for (const st of ALL_STAGES) m[st] = [];
    for (const r of rows) (m[r.recruitment_stage] ??= []).push(r);
    return m;
  }, [rows]);

  const move = async (id: string, stage: string) => {
    const c = rows.find((r) => r.id === id);
    if (!c || c.recruitment_stage === stage) return;
    const prev = rows;
    setRows(rows.map((r) => (r.id === id ? { ...r, recruitment_stage: stage as CandidateRow["recruitment_stage"] } : r)));
    const ok = await run(() => api.setStage(id, stage), `${c.candidate_code} → ${tv("stage", stage)}`);
    if (ok === undefined) setRows(prev);
    onChanged();
  };

  const lane = (st: string, side: boolean) => (
    <section key={st} className={`lane ${side ? "lane-side" : ""}`} data-over={over === st} aria-label={tv("stage", st)} data-stage={st}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== st) setOver(st); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
      onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) void move(id, st); }}>
      <div className="lane-head">
        <h3 className="text-[12.5px] font-semibold tracking-wide text-[var(--color-emerald-900)]">{tv("stage", st)}</h3>
        <span className="text-[12px] font-medium tabular-nums text-[var(--color-ink-3)]">{byStage[st].length}</span>
      </div>
      <div className="lane-body">
        {byStage[st].map((c) => (
          <article key={c.id} className="kcard" draggable data-dragging={dragging === c.id} data-id={c.id}
            onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.id); e.dataTransfer.effectAllowed = "move"; setDragging(c.id); }}
            onDragEnd={() => setDragging(null)}>
            <CardBody c={c} />
            <label className="mt-2.5 flex items-center gap-2 border-t border-[var(--color-line)] pt-2 text-[11px] text-[var(--color-ink-3)]">
              <span className="sr-only">{t("cand.moveTo")}</span>
              <Icon name="arrow" className="h-3.5 w-3.5 flex-none" />
              <select className="select select-sm" value={c.recruitment_stage} onChange={(e) => void move(c.id, e.target.value)} aria-label={`${t("cand.moveTo")} — ${c.candidate_code}`}>
                {ALL_STAGES.map((x) => <option key={x} value={x}>{tv("stage", x)}</option>)}
              </select>
            </label>
          </article>
        ))}
        {byStage[st].length === 0 && <div className="py-6 text-center text-[11.5px] text-[var(--color-ink-3)]">—</div>}
      </div>
    </section>
  );

  return (
    <div className="fade-in">
      <p className="mb-3 text-[12px] text-[var(--color-ink-3)]">{rows.length} {t("cand.count")} · {t("cand.dragHint")}</p>
      <div className="kanban">{MAIN_STAGES.map((st) => lane(st, false))}</div>
      <h2 className="eyebrow mb-3 mt-6">{t("cand.sideLanes")}</h2>
      <div className="kanban">{SIDE_STAGES.map((st) => lane(st, true))}</div>
    </div>
  );
}

function ListView({ rows }: { rows: CandidateRow[] }) {
  if (!rows.length) return <div className="card"><Empty /></div>;
  return (
    <div className="card tbl-wrap fade-in">
      <table className="tbl">
        <thead><tr>
          <th>{t("cand.code")}</th><th>{t("name")}</th><th>{t("cand.filterStage")}</th><th>{t("f.work_type")}</th><th>{t("cand.filterSource")}</th>
          <th>{t("prof.consent")}</th><th>{t("conv.title")}</th><th>{t("cand.lastActivity")}</th>
        </tr></thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id} className="cursor-pointer" onClick={(e) => { if (!(e.target as HTMLElement).closest("a")) navigate(`/candidates/${c.id}`); }}>
              <td className="mono">{c.candidate_code}</td>
              <td><A to={`/candidates/${c.id}`} className="font-medium hover:underline">{displayName(c.full_name)}</A>
                {c.phone && <div className="text-[11.5px] text-[var(--color-ink-3)]">{c.phone}</div>}</td>
              <td><StageChip stage={c.recruitment_stage} /></td>
              <td>{tv("wt", c.work_type)}</td>
              <td>{tv("src", c.lead_source)}{c.campaign_name && <div className="text-[11.5px] text-[var(--color-ink-3)]">{c.campaign_name}</div>}</td>
              <td><ConsentChip status={c.consent_status} /></td>
              <td><ModeChip mode={c.conversation_mode} /></td>
              <td className="whitespace-nowrap text-[12px] text-[var(--color-ink-2)]">{fmtDateTime(c.last_activity_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AddCandidate({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { run, busy } = useAction();
  const [b, setB] = useState({ full_name: "", phone: "", email: "", work_type: "undecided", lead_source: "referral", notes: "", consent: false });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await run(() => api.createCandidate({
      full_name: b.full_name, phone: b.phone || undefined, email: b.email || undefined, work_type: b.work_type, lead_source: b.lead_source,
      consent_obtained: true, notes: b.notes || undefined,
    }), t("saved"));
    if (r) { onClose(); navigate(`/candidates/${r.candidate.id}`); }
  };
  return (
    <Modal open={open} onClose={onClose} title={t("cand.add")}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label={t("f.full_name")} className="sm:col-span-2"><input className="input" required value={b.full_name} onChange={(e) => setB({ ...b, full_name: e.target.value })} /></Field>
        <Field label={t("f.phone")}><input className="input" value={b.phone} onChange={(e) => setB({ ...b, phone: e.target.value })} /></Field>
        <Field label={t("f.email")}><input className="input" type="email" value={b.email} onChange={(e) => setB({ ...b, email: e.target.value })} /></Field>
        <Field label={t("f.work_type")}><select className="select" value={b.work_type} onChange={(e) => setB({ ...b, work_type: e.target.value })}>{WORK_TYPES.map((x) => <option key={x} value={x}>{tv("wt", x)}</option>)}</select></Field>
        <Field label={t("cand.filterSource")}><select className="select" value={b.lead_source} onChange={(e) => setB({ ...b, lead_source: e.target.value })}>{SOURCES.map((x) => <option key={x} value={x}>{tv("src", x)}</option>)}</select></Field>
        <Field label={t("notes")} className="sm:col-span-2"><textarea className="textarea" value={b.notes} onChange={(e) => setB({ ...b, notes: e.target.value })} /></Field>
        <label className="check sm:col-span-2"><input type="checkbox" required checked={b.consent} onChange={(e) => setB({ ...b, consent: e.target.checked })} />{t("cand.consentOffline")}</label>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
          <button className="btn btn-primary" disabled={busy || !b.consent}>{t("create")}</button>
        </div>
      </form>
    </Modal>
  );
}
