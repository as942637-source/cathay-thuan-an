import { useState } from "react";
import { api, type Delivery, type Interview } from "../api";
import { fmtDate, t, tv } from "../i18n";
import { A, Async, Card, DeliveryChip, Empty, Field, Icon, IntChip, Modal, PageHeader, displayName, useAction, useApp, useLoad } from "../ui";

const STATUSES = ["requested", "confirmed", "rescheduled", "completed", "cancelled", "no_show"];

export function Interviews() {
  const [status, setStatus] = useState("");
  const s = useLoad(() => api.interviews(status || undefined), [status]);
  const [notify, setNotify] = useState(true);
  const [last, setLast] = useState<Record<string, Delivery | null>>({});
  const [resched, setResched] = useState<Interview | null>(null);

  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("nav.interviews")}>
        <label className="check rounded-[9px] border border-[var(--color-line-2)] bg-[var(--color-paper)] px-3 py-2">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />{t("intv.notify")}
        </label>
        <select className="select w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("status")}>
          <option value="">{t("all")}</option>{STATUSES.map((x) => <option key={x} value={x}>{tv("int", x)}</option>)}
        </select>
      </PageHeader>
      <Async s={s}>
        {(d) => {
          if (!d.interviews.length) return <div className="card"><Empty text={t("intv.none")} icon="calendar" /></div>;
          const groups = new Map<string, Interview[]>();
          for (const i of d.interviews) groups.set(i.interview_date, [...(groups.get(i.interview_date) ?? []), i]);
          return (
            <div className="flex flex-col gap-5 fade-in">
              {[...groups.entries()].map(([date, rows]) => (
                <Card key={date} title={<div className="flex items-baseline gap-3"><h2 className="card-title">{fmtDate(date)}</h2><span className="mono text-[11.5px] text-[var(--color-ink-3)]">{date}</span></div>} pad={false}>
                  <ul className="m-0 list-none p-0">
                    {rows.map((i) => (
                      <Row key={i.id} i={i} notify={notify} delivery={last[i.id]} onDone={(dl) => { setLast((x) => ({ ...x, [i.id]: dl })); void s.reload(true); }} onReschedule={() => setResched(i)} />
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          );
        }}
      </Async>
      {resched && <Reschedule i={resched} notify={notify} slots={s.data?.slots ?? []} onClose={() => setResched(null)}
        onDone={(dl) => { setLast((x) => ({ ...x, [resched.id]: dl })); setResched(null); void s.reload(true); }} />}
    </>
  );
}

function Row({ i, notify, delivery, onDone, onReschedule }: { i: Interview; notify: boolean; delivery: Delivery | null | undefined; onDone: (d: Delivery | null) => void; onReschedule: () => void }) {
  const { run, busy } = useAction();
  const { refreshBadges } = useApp();
  const act = async (status: string) => {
    const r = await run(() => api.patchInterview(i.id, { status, notify_candidate: notify }), tv("int", status));
    if (r) { onDone(r.delivery); refreshBadges(); }
  };
  const open = ["requested", "confirmed", "rescheduled"].includes(i.status);
  return (
    <li className="grid gap-3 border-b border-[var(--color-line)] px-[22px] py-4 last:border-0 md:grid-cols-[80px_1fr_auto] md:items-center">
      <div className="num text-[26px] leading-none text-[var(--color-emerald-900)]">{i.interview_time}</div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <A to={`/candidates/${i.candidate_id}`} className="font-medium hover:underline">{displayName(i.full_name)}</A>
          <span className="mono text-[11px] text-[var(--color-ink-3)]">{i.candidate_code}</span>
          <IntChip status={i.status} />
          <span className="chip">{tv("wt", i.work_type)}</span>
        </div>
        <div className="mt-1 text-[12px] text-[var(--color-ink-3)]">
          {[i.phone, i.interviewer_name, i.requested_via && `via ${i.requested_via}`, i.location].filter(Boolean).join(" · ")}
        </div>
        {delivery !== undefined && (
          <div className="mt-2 flex items-center gap-2 text-[12px]"><span className="text-[var(--color-ink-3)]">{t("intv.delivery")}:</span>
            {delivery ? <DeliveryChip status={delivery.status} error={delivery.error} /> : <span className="chip chip-outline">—</span>}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 md:justify-end">
        {i.status === "requested" && <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => act("confirmed")}><Icon name="check" className="h-3.5 w-3.5" />{t("intv.confirm")}</button>}
        {open && <button className="btn btn-sm" disabled={busy} onClick={onReschedule}>{t("intv.reschedule")}</button>}
        {open && <button className="btn btn-sm" disabled={busy} onClick={() => act("completed")}>{t("intv.complete")}</button>}
        {open && <button className="btn btn-sm" disabled={busy} onClick={() => act("no_show")}>{t("intv.noShow")}</button>}
        {open && <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => act("cancelled")}>{t("intv.cancel")}</button>}
      </div>
    </li>
  );
}

function Reschedule({ i, notify, slots, onClose, onDone }: { i: Interview; notify: boolean; slots: { date: string; time: string }[]; onClose: () => void; onDone: (d: Delivery | null) => void }) {
  const { run, busy } = useAction();
  const [date, setDate] = useState(slots[0]?.date ?? i.interview_date);
  const [time, setTime] = useState(slots[0]?.time ?? i.interview_time);
  return (
    <Modal open onClose={onClose} title={`${t("intv.reschedule")} · ${i.candidate_code}`}>
      <form className="flex flex-col gap-4" onSubmit={async (e) => {
        e.preventDefault();
        const r = await run(() => api.patchInterview(i.id, { status: "rescheduled", interview_date: date, interview_time: time, notify_candidate: notify }), t("saved"));
        if (r) onDone(r.delivery);
      }}>
        {slots.length > 0 && (
          <Field label={t("prof.slot")}>
            <select className="select" value={`${date}|${time}`} onChange={(e) => { const [d, tm] = e.target.value.split("|"); setDate(d); setTime(tm); }}>
              {!slots.some((s) => s.date === date && s.time === time) && <option value={`${date}|${time}`}>{date} · {time}</option>}
              {slots.map((s) => <option key={`${s.date}|${s.time}`} value={`${s.date}|${s.time}`}>{fmtDate(s.date)} · {s.time}</option>)}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("date")}><input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label={t("time")}><input className="input" type="time" required value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        </div>
        <p className="m-0 text-[12px] text-[var(--color-ink-3)]">{notify ? `✓ ${t("intv.notify")}` : ""}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
          <button className="btn btn-primary" disabled={busy}>{t("save")}</button>
        </div>
      </form>
    </Modal>
  );
}
