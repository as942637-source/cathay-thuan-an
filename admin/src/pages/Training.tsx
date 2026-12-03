import { useState } from "react";
import { api } from "../api";
import { t, tv } from "../i18n";
import { A, Async, Empty, PageHeader, StageChip, displayName, useAction, useLoad } from "../ui";

const TS = ["not_started", "orientation", "course_in_progress", "course_completed", "exam_registered", "exam_taken", "licensed", "onboarded"];
const ES = ["not_registered", "registered", "passed", "failed", "retake"];
const CS = ["none", "pending", "issued"];

export function Training() {
  const s = useLoad(() => api.training());
  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("nav.training")} />
      <Async s={s}>
        {(d) => d.training.length === 0 ? <div className="card"><Empty icon="book" /></div> : (
          <div className="card tbl-wrap fade-in">
            <table className="tbl">
              <thead><tr><th>{t("name")}</th><th>{t("tr.stage")}</th><th>{t("tr.exam")}</th><th>{t("tr.examDate")}</th><th>{t("tr.cert")}</th><th>{t("notes")}</th></tr></thead>
              <tbody>{d.training.map((r) => <Row key={r.candidate_id} r={r} onSaved={() => s.reload(true)} />)}</tbody>
            </table>
          </div>
        )}
      </Async>
    </>
  );
}

function Row({ r, onSaved }: { r: Record<string, any>; onSaved: () => void }) {
  const { run, busy } = useAction();
  const [notes, setNotes] = useState<string>(r.training_notes ?? "");
  const patch = async (b: Record<string, unknown>) => { if (await run(() => api.patchTraining(r.candidate_id, b), t("saved"))) onSaved(); };
  return (
    <tr>
      <td className="min-w-[170px]">
        <A to={`/candidates/${r.candidate_id}`} className="font-medium hover:underline">{displayName(r.full_name)}</A>
        <div className="mt-1 flex flex-wrap items-center gap-1.5"><span className="mono text-[11px] text-[var(--color-ink-3)]">{r.candidate_code}</span><StageChip stage={r.recruitment_stage} /></div>
      </td>
      <td><select className="select select-sm min-w-[150px]" disabled={busy} value={r.training_stage} aria-label={t("tr.stage")} onChange={(e) => patch({ training_stage: e.target.value })}>{TS.map((x) => <option key={x} value={x}>{tv("ts", x)}</option>)}</select></td>
      <td><select className="select select-sm min-w-[120px]" disabled={busy} value={r.exam_status} aria-label={t("tr.exam")} onChange={(e) => patch({ exam_status: e.target.value })}>{ES.map((x) => <option key={x} value={x}>{tv("es", x)}</option>)}</select></td>
      <td><input type="date" className="input h-[28px] min-w-[140px] text-[12px]" disabled={busy} value={r.exam_date ?? ""} aria-label={t("tr.examDate")} onChange={(e) => patch({ exam_date: e.target.value })} /></td>
      <td><select className="select select-sm min-w-[100px]" disabled={busy} value={r.certificate_status} aria-label={t("tr.cert")} onChange={(e) => patch({ certificate_status: e.target.value })}>{CS.map((x) => <option key={x} value={x}>{tv("cs", x)}</option>)}</select></td>
      <td className="min-w-[220px]">
        <input className="input h-[28px] text-[12px]" value={notes} aria-label={t("notes")} onChange={(e) => setNotes(e.target.value)}
          onBlur={() => { if (notes !== (r.training_notes ?? "")) void patch({ training_notes: notes }); }} />
      </td>
    </tr>
  );
}
