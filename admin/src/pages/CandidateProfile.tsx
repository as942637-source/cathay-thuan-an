import { useEffect, useState } from "react";
import { ALL_STAGES, SOURCES, WORK_TYPES, api, type Candidate } from "../api";
import { fmtDate, fmtDateTime, t, tv } from "../i18n";
import { navigate } from "../router";
import { A, Async, Card, ConsentChip, Empty, Field, Icon, IntChip, Modal, ModeChip, PageHeader, StageChip, displayName, useAction, useApp, useLoad } from "../ui";

const TEXT_FIELDS = ["full_name", "phone", "email", "location", "employment_status", "education_level", "insurance_experience", "preferred_interview_time"] as const;

export function CandidateProfile({ id }: { id: string }) {
  const s = useLoad(() => api.candidate(id), [id]);
  return <Async s={s} rows={8}>{(d) => <Profile d={d} reload={() => s.reload(true)} />}</Async>;
}

type Data = Awaited<ReturnType<typeof api.candidate>>;

function Profile({ d, reload }: { d: Data; reload: () => void }) {
  const { isAdmin } = useApp();
  const c = d.candidate;
  const { run, busy } = useAction();
  const [form, setForm] = useState<Partial<Candidate>>({});
  const [del, setDel] = useState(false);
  const [stage, setStage] = useState(c.recruitment_stage);
  const [stageNote, setStageNote] = useState("");
  useEffect(() => { setForm({}); setStage(c.recruitment_stage); }, [c]);

  const val = <K extends keyof Candidate>(k: K) => (k in form ? form[k] : c[k]) as Candidate[K];
  const set = (k: keyof Candidate, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const dirty = Object.keys(form).length > 0;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = { ...form };
    if (typeof body.top_concerns === "string") body.top_concerns = (body.top_concerns as string).split(",").map((x) => x.trim()).filter(Boolean);
    if (await run(() => api.patchCandidate(c.id, body), t("saved"))) reload();
  };

  return (
    <>
      <div className="mb-3"><A to="/candidates" className="btn btn-ghost btn-sm -ml-2"><Icon name="back" className="h-4 w-4" />{t("nav.candidates")}</A></div>
      <PageHeader eyebrow={c.candidate_code} title={displayName(c.full_name)}>
        <StageChip stage={c.recruitment_stage} />
        <ConsentChip status={c.consent_status} />
        {isAdmin && <a className="btn btn-sm" href={api.exportUrl(c.id)} download={`${c.candidate_code}.json`}><Icon name="download" className="h-3.5 w-3.5" />{t("prof.export")}</a>}
        {isAdmin && <button className="btn btn-sm btn-danger" onClick={() => setDel(true)}><Icon name="trash" className="h-3.5 w-3.5" />{t("prof.delete")}</button>}
      </PageHeader>

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title={t("prof.basic")}>
            <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
              {TEXT_FIELDS.map((k) => (
                <Field key={k} label={t(`f.${k}`)}><input className="input" value={(val(k) as string) ?? ""} onChange={(e) => set(k, e.target.value)} /></Field>
              ))}
              <Field label={t("f.work_type")}>
                <select className="select" value={val("work_type")} onChange={(e) => set("work_type", e.target.value)}>{WORK_TYPES.map((x) => <option key={x} value={x}>{tv("wt", x)}</option>)}</select>
              </Field>
              <Field label={t("f.age")}>
                <select className="select" value={val("age_or_eligibility_status") ?? "unknown"} onChange={(e) => set("age_or_eligibility_status", e.target.value)}>
                  {["unknown", "declared_18_plus", "declared_under_18", "needs_review"].map((x) => <option key={x} value={x}>{tv("age", x)}</option>)}
                </select>
              </Field>
              <Field label={t("f.interest_level")}>
                <select className="select" value={val("interest_level") ?? "unknown"} onChange={(e) => set("interest_level", e.target.value)}>
                  {["unknown", "low", "medium", "high"].map((x) => <option key={x} value={x}>{tv("lvl", x)}</option>)}
                </select>
              </Field>
              <Field label={t("f.exam_intent")}>
                <select className="select" value={val("exam_intent") ?? "unknown"} onChange={(e) => set("exam_intent", e.target.value)}>
                  {["unknown", "yes", "no", "later"].map((x) => <option key={x} value={x}>{tv("exam", x)}</option>)}
                </select>
              </Field>
              <Field label={t("f.language")}>
                <select className="select" value={val("preferred_language") ?? "vi"} onChange={(e) => set("preferred_language", e.target.value)}>
                  {["vi", "zh", "en"].map((x) => <option key={x} value={x}>{tv("lang", x)}</option>)}
                </select>
              </Field>
              <Field label={t("cand.filterSource")}>
                <select className="select" value={val("lead_source")} onChange={(e) => set("lead_source", e.target.value)}>{SOURCES.map((x) => <option key={x} value={x}>{tv("src", x)}</option>)}</select>
              </Field>
              <Field label={t("prof.motivation")} className="sm:col-span-2"><textarea className="textarea" rows={2} value={val("motivation") ?? ""} onChange={(e) => set("motivation", e.target.value)} /></Field>
              <Field label={t("prof.needs")} className="sm:col-span-2"><textarea className="textarea" rows={2} value={val("main_needs") ?? ""} onChange={(e) => set("main_needs", e.target.value)} /></Field>
              <Field label={`${t("prof.concerns")} (,)`} className="sm:col-span-2">
                <input className="input" value={Array.isArray(val("top_concerns")) ? (val("top_concerns") as string[]).join(", ") : ((val("top_concerns") as unknown as string) ?? "")}
                  onChange={(e) => set("top_concerns", e.target.value)} />
              </Field>
              <div className="flex items-center justify-end gap-2 sm:col-span-2">
                {dirty && <button type="button" className="btn" onClick={() => setForm({})}>{t("cancel")}</button>}
                <button className="btn btn-primary" disabled={!dirty || busy}>{t("save")}</button>
              </div>
            </form>
          </Card>

          <Card title={t("prof.summary")}>
            {c.ai_summary ? <p className="m-0 whitespace-pre-wrap leading-relaxed">{c.ai_summary}</p> : <Empty text={t("none")} icon="bot" />}
            {c.top_concerns && c.top_concerns.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">{c.top_concerns.map((x) => <span key={x} className="chip chip-gold">{x}</span>)}</div>
            )}
          </Card>

          <Card title={t("prof.conversations")} pad={false}>
            {d.conversations.length === 0 ? <Empty /> : (
              <ul className="m-0 list-none p-0">
                {d.conversations.map((cv) => (
                  <li key={cv.id} className="border-b border-[var(--color-line)] px-[22px] py-3 last:border-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip chip-outline">{tv("src", cv.channel)}</span><ModeChip mode={cv.mode} />
                      <span className="text-[12px] text-[var(--color-ink-3)]">{fmtDateTime(cv.updated_at)}</span>
                      <A to={`/conversations/${cv.id}`} className="btn btn-sm ml-auto">{t("dash.open")}<Icon name="arrow" className="h-3.5 w-3.5" /></A>
                    </div>
                    {cv.ai_summary && <p className="mb-0 mt-2 text-[13px] text-[var(--color-ink-2)]">{cv.ai_summary}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t("prof.activity")}>
            {d.activity.length === 0 ? <Empty /> : (
              <ol className="timeline m-0">
                {d.activity.slice(0, 40).map((a, i) => (
                  <li key={i}>
                    <div className="text-[13px]"><span className="font-medium">{a.action.replace(/_/g, " ")}</span>
                      <span className="text-[var(--color-ink-3)]"> · {a.actor_name ?? a.actor}</span></div>
                    <div className="text-[11.5px] text-[var(--color-ink-3)]">{fmtDateTime(a.created_at)}
                      {a.details && Object.keys(a.details).length > 0 && <span className="mono mt-0.5 block [overflow-wrap:anywhere]">{JSON.stringify(a.details).slice(0, 160)}</span>}</div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card title={t("prof.changeStage")}>
            <div className="flex flex-col gap-3">
              <select className="select" value={stage} onChange={(e) => setStage(e.target.value as typeof stage)} aria-label={t("prof.changeStage")}>
                {ALL_STAGES.map((x) => <option key={x} value={x}>{tv("stage", x)}</option>)}
              </select>
              <input className="input" placeholder={t("notes")} value={stageNote} onChange={(e) => setStageNote(e.target.value)} aria-label={t("notes")} />
              <button className="btn btn-primary" disabled={busy || stage === c.recruitment_stage} onClick={async () => {
                if (await run(() => api.setStage(c.id, stage, stageNote || undefined), t("saved"))) { setStageNote(""); reload(); }
              }}>{t("save")}</button>
            </div>
          </Card>

          <Card title={t("prof.source")}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
              <dt className="text-[var(--color-ink-3)]">{t("cand.filterSource")}</dt><dd className="m-0">{tv("src", c.lead_source)}</dd>
              <dt className="text-[var(--color-ink-3)]">{t("f.campaign")}</dt><dd className="m-0">{d.campaign ? `${d.campaign.campaign_name} (${d.campaign.campaign_code})` : "—"}</dd>
              {c.landing_page && <><dt className="text-[var(--color-ink-3)]">{t("f.landing")}</dt><dd className="m-0 mono truncate">{c.landing_page}</dd></>}
              <dt className="text-[var(--color-ink-3)]">{t("camp.channel")}</dt><dd className="m-0 flex flex-wrap gap-1">{d.channels.map((x) => <span key={x.channel} className="chip chip-outline">{tv("src", x.channel)}</span>)}</dd>
              <dt className="text-[var(--color-ink-3)]">{t("f.created")}</dt><dd className="m-0">{fmtDateTime(c.created_at)}</dd>
            </dl>
          </Card>

          <Card title={t("prof.consent")}>
            <div className="mb-3"><ConsentChip status={c.consent_status} /></div>
            {d.consents.length === 0 ? <p className="m-0 text-[13px] text-[var(--color-ink-3)]">—</p> : (
              <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[12.5px]">
                {d.consents.map((x, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-2">
                    <span className="mono">{x.consent_type}</span>
                    <span className="text-[var(--color-ink-3)]">v{x.consent_text_version} · {tv("src", x.source_channel)} · {fmtDateTime(x.consent_timestamp)}</span>
                    {x.withdrawal_timestamp && <span className="chip chip-danger">{t("consent.withdrawn")} {fmtDateTime(x.withdrawal_timestamp)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <InterviewsCard d={d} reload={reload} />

          <Card title={t("prof.training")} actions={<A to="/training" className="btn btn-sm">{t("nav.training")}</A>}>
            {d.training ? (
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
                <dt className="text-[var(--color-ink-3)]">{t("tr.stage")}</dt><dd className="m-0">{tv("ts", d.training.training_stage)}</dd>
                <dt className="text-[var(--color-ink-3)]">{t("tr.exam")}</dt><dd className="m-0">{tv("es", d.training.exam_status)}</dd>
                <dt className="text-[var(--color-ink-3)]">{t("tr.examDate")}</dt><dd className="m-0">{d.training.exam_date ? fmtDate(String(d.training.exam_date).slice(0, 10)) : "—"}</dd>
                <dt className="text-[var(--color-ink-3)]">{t("tr.cert")}</dt><dd className="m-0">{tv("cs", d.training.certificate_status)}</dd>
              </dl>
            ) : <p className="m-0 text-[13px] text-[var(--color-ink-3)]">{t("prof.noTraining")}</p>}
          </Card>

          <Card title={t("prof.tasks")} pad={false}>
            {d.tasks.length === 0 ? <Empty /> : (
              <ul className="m-0 list-none p-0">
                {d.tasks.map((tk) => (
                  <li key={tk.id} className="flex flex-wrap items-center gap-2 border-b border-[var(--color-line)] px-[22px] py-3 last:border-0">
                    <span className="min-w-0 flex-1 text-[13px]">{tk.title}{tk.due_at && <span className="block text-[11.5px] text-[var(--color-ink-3)]">{fmtDateTime(tk.due_at)}</span>}</span>
                    <select className="select select-sm w-auto" value={tk.status} aria-label={t("status")}
                      onChange={async (e) => { const v = e.target.value; if (await run(() => api.patchTask(tk.id, v), t("saved"))) reload(); }}>
                      {["pending_review", "approved", "done", "dismissed"].map((x) => <option key={x} value={x}>{tv("task", x)}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <DeleteDialog open={del} onClose={() => setDel(false)} id={c.id} code={c.candidate_code} />
    </>
  );
}

function InterviewsCard({ d, reload }: { d: Data; reload: () => void }) {
  const { run, busy } = useAction();
  const [adding, setAdding] = useState(false);
  const [slots, setSlots] = useState<{ date: string; time: string }[] | null>(null);
  const [slot, setSlot] = useState("");
  useEffect(() => { if (adding && !slots) api.interviews().then((r) => { setSlots(r.slots); setSlot(r.slots[0] ? `${r.slots[0].date}|${r.slots[0].time}` : ""); }).catch(() => setSlots([])); }, [adding, slots]);
  return (
    <Card title={t("prof.interviews")} actions={<button className="btn btn-sm" onClick={() => setAdding((v) => !v)}><Icon name="plus" className="h-3.5 w-3.5" />{t("prof.addInterview")}</button>}>
      {adding && (
        <div className="mb-4 flex flex-wrap items-end gap-2 rounded-[10px] bg-[var(--color-ivory-2)] p-3">
          <Field label={t("prof.slot")} className="min-w-[200px] flex-1">
            <select className="select" value={slot} onChange={(e) => setSlot(e.target.value)} disabled={!slots}>
              {!slots && <option>{t("loading")}</option>}
              {slots?.map((s) => <option key={`${s.date}|${s.time}`} value={`${s.date}|${s.time}`}>{fmtDate(s.date)} · {s.time}</option>)}
            </select>
          </Field>
          <button className="btn btn-primary" disabled={busy || !slot} onClick={async () => {
            const [date, time] = slot.split("|");
            if (await run(() => api.createInterview({ candidate_id: d.candidate.id, date, time }), t("saved"))) { setAdding(false); setSlots(null); reload(); }
          }}>{t("create")}</button>
        </div>
      )}
      {d.interviews.length === 0 ? <p className="m-0 text-[13px] text-[var(--color-ink-3)]">{t("intv.none")}</p> : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {d.interviews.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="num text-[16px]">{String(i.interview_time).slice(0, 5)}</span>
              <span>{fmtDate(String(i.interview_date).slice(0, 10))}</span>
              <IntChip status={i.status} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DeleteDialog({ open, onClose, id, code }: { open: boolean; onClose: () => void; id: string; code: string }) {
  const { run, busy } = useAction();
  const [reason, setReason] = useState("");
  const [typed, setTyped] = useState("");
  return (
    <Modal open={open} onClose={onClose} title={t("prof.delete")}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api.deleteCandidate(id, reason), t("saved")) !== undefined) { onClose(); navigate("/candidates"); }
      }}>
        <div className="banner banner-danger"><Icon name="alert" />{t("prof.deleteConfirm")}</div>
        <Field label={t("prof.deleteReason")}><input className="input" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Field label={`${t("confirm")}: ${code}`}><input className="input mono" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={code} /></Field>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
          <button className="btn btn-danger" disabled={busy || typed !== code || reason.length < 3}><Icon name="trash" className="h-4 w-4" />{t("delete")}</button>
        </div>
      </form>
    </Modal>
  );
}
