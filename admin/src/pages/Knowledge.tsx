import { useState } from "react";
import { api, type KbDoc } from "../api";
import { fmtDateTime, t, tv } from "../i18n";
import { Async, Card, Empty, Field, Icon, KbChip, Modal, PageHeader, useAction, useLoad } from "../ui";

type Edit = { mode: "new" } | { mode: "edit"; doc: KbDoc };

export function Knowledge() {
  const s = useLoad(() => api.knowledge());
  const [edit, setEdit] = useState<Edit | null>(null);
  const [versions, setVersions] = useState<KbDoc | null>(null);
  const [filter, setFilter] = useState("");

  return (
    <>
      <PageHeader eyebrow={t("kb.onlyApproved")} title={t("kb.title")}>
        <select className="select w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={t("status")}>
          <option value="">{t("all")}</option>{["pending_review", "approved", "draft", "archived"].map((x) => <option key={x} value={x}>{tv("kbs", x)}</option>)}
        </select>
        <button className="btn btn-primary" onClick={() => setEdit({ mode: "new" })}><Icon name="plus" className="h-4 w-4" />{t("kb.new")}</button>
      </PageHeader>
      <Async s={s} rows={6}>
        {(d) => {
          const docs = d.documents.filter((x) => !filter || x.approval_status === filter);
          const cats = d.categories.filter((c) => docs.some((x) => x.category === c));
          return (
            <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
              <div className="flex min-w-0 flex-col gap-5">
                {d.conflicts.length > 0 && (
                  <div className="banner banner-danger" role="alert">
                    <Icon name="alert" />
                    <div><div className="font-medium">{t("kb.conflict")}</div>
                      <ul className="mb-0 mt-1 pl-4">{d.conflicts.map((c) => <li key={c.topic_key + c.language}><span className="mono">{c.topic_key}</span> ({c.language}): {c.documents.map((x) => x.title).join(" ↔ ")}</li>)}</ul>
                    </div>
                  </div>
                )}
                {cats.length === 0 && <div className="card"><Empty icon="library" /></div>}
                {cats.map((cat) => (
                  <Card key={cat} title={<div className="flex items-baseline gap-3"><h2 className="card-title">{tv("cat", cat)}</h2><span className="mono text-[11px] text-[var(--color-ink-3)]">{cat}</span></div>} pad={false}>
                    <ul className="m-0 list-none p-0">
                      {docs.filter((x) => x.category === cat).map((doc) => (
                        <DocRow key={doc.id} doc={doc} onEdit={() => setEdit({ mode: "edit", doc })} onVersions={() => setVersions(doc)} onChanged={() => s.reload(true)} />
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
              <SearchBox />
            </div>
          );
        }}
      </Async>
      {edit && <Editor edit={edit} categories={s.data?.categories ?? []} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void s.reload(true); }} />}
      {versions && <Versions doc={versions} onClose={() => setVersions(null)} />}
    </>
  );
}

function DocRow({ doc, onEdit, onVersions, onChanged }: { doc: KbDoc; onEdit: () => void; onVersions: () => void; onChanged: () => void }) {
  const { run, busy } = useAction();
  const status = async (st: string) => { if (await run(() => api.kbStatus(doc.id, st), tv("kbs", st))) onChanged(); };
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--color-line)] px-[22px] py-3.5 last:border-0" data-doc={doc.id}>
      <div className="min-w-0 flex-1 basis-[260px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{doc.title}</span><KbChip status={doc.approval_status} />
          <span className="chip chip-outline">{tv("lang", doc.language)}</span>
        </div>
        <div className="mt-1 text-[11.5px] text-[var(--color-ink-3)]">
          {doc.topic_key && <span className="mono">{doc.topic_key} · </span>}v{doc.version} · {fmtDateTime(doc.updated_at)}{doc.approved_by_name && ` · ✓ ${doc.approved_by_name}`}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {doc.approval_status !== "approved" && doc.approval_status !== "archived" && <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => status("approved")}><Icon name="check" className="h-3.5 w-3.5" />{t("kb.approve")}</button>}
        {doc.approval_status === "approved" && <button className="btn btn-sm" disabled={busy} onClick={() => status("pending_review")}>{t("kb.toReview")}</button>}
        {doc.approval_status === "archived" && <button className="btn btn-sm" disabled={busy} onClick={() => status("pending_review")}>{t("kb.toReview")}</button>}
        <button className="btn btn-sm" onClick={onEdit}>{t("edit")}</button>
        <button className="btn btn-sm btn-ghost" onClick={onVersions}>{t("kb.versions")}</button>
        {doc.approval_status !== "archived" && <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => status("archived")}>{t("kb.archive")}</button>}
        <button className="btn btn-sm btn-danger" disabled={busy} aria-label={`${t("delete")} ${doc.title}`} onClick={async () => {
          if (confirm(`${t("delete")}: ${doc.title}?`) && (await run(() => api.kbDelete(doc.id), t("saved")))) onChanged();
        }}><Icon name="trash" className="h-3.5 w-3.5" /></button>
      </div>
    </li>
  );
}

function Editor({ edit, categories, onClose, onSaved }: { edit: Edit; categories: string[]; onClose: () => void; onSaved: () => void }) {
  const { run, busy } = useAction();
  const init = edit.mode === "edit" ? edit.doc : null;
  const [b, setB] = useState({
    title: init?.title ?? "", category: init?.category ?? "faq", topic_key: init?.topic_key ?? "", language: init?.language ?? "vi",
    document_content: init?.document_content ?? "", source: init?.source ?? "",
  });
  const set = (k: keyof typeof b) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setB({ ...b, [k]: e.target.value });
  return (
    <Modal open wide onClose={onClose} title={init ? `${t("edit")} · ${init.title}` : t("kb.new")}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault();
        const body = { ...b, topic_key: b.topic_key || null, source: b.source || null };
        const r = await run(() => (init ? api.kbUpdate(init.id, body) : api.kbCreate(body)), t("saved"));
        if (r) onSaved();
      }}>
        {init?.approval_status === "approved" && <div className="banner banner-warn sm:col-span-2"><Icon name="alert" />{t("kb.editApprovedWarn")}</div>}
        <Field label={t("name")} className="sm:col-span-2"><input className="input" required maxLength={200} value={b.title} onChange={set("title")} /></Field>
        <Field label={t("kb.category")}><select className="select" value={b.category} onChange={set("category")}>{categories.map((c) => <option key={c} value={c}>{tv("cat", c)}</option>)}</select></Field>
        <Field label={t("kb.lang")}><select className="select" value={b.language} onChange={set("language")}>{["vi", "zh", "en", "all"].map((x) => <option key={x} value={x}>{tv("lang", x)}</option>)}</select></Field>
        <Field label={t("kb.topic")}><input className="input mono" maxLength={80} value={b.topic_key} onChange={set("topic_key")} placeholder="part_time.income" /></Field>
        <Field label={t("kb.source")}><input className="input" maxLength={500} value={b.source} onChange={set("source")} /></Field>
        <Field label={t("kb.content")} className="sm:col-span-2"><textarea className="textarea" required rows={12} value={b.document_content} onChange={set("document_content")} /></Field>
        <div className="flex items-center justify-end gap-2 sm:col-span-2">
          <span className="mr-auto text-[12px] text-[var(--color-ink-3)]">{t("kb.onlyApproved")}</span>
          <button type="button" className="btn" onClick={onClose}>{t("cancel")}</button>
          <button className="btn btn-primary" disabled={busy}>{t("save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function Versions({ doc, onClose }: { doc: KbDoc; onClose: () => void }) {
  const s = useLoad(() => api.kbDoc(doc.id), [doc.id]);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Modal open wide onClose={onClose} title={`${t("kb.versions")} · ${doc.title}`}>
      <Async s={s}>
        {(d) => (
          <ol className="timeline m-0">
            {d.versions.map((v) => (
              <li key={v.version}>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="num text-[17px]">v{v.version}</span><KbChip status={v.approval_status} />
                  <span className="text-[var(--color-ink-3)]">{v.changed_by_name ?? "—"} · {fmtDateTime(v.created_at)}</span>
                  <button className="btn btn-sm btn-ghost" aria-expanded={open === v.version} onClick={() => setOpen(open === v.version ? null : v.version)}>{t("kb.content")}</button>
                </div>
                {open === v.version && <pre className="mt-2 max-h-[260px] overflow-auto whitespace-pre-wrap rounded-[8px] bg-[var(--color-ivory-2)] p-3 text-[12px]">{v.document_content}</pre>}
              </li>
            ))}
          </ol>
        )}
      </Async>
    </Modal>
  );
}

function SearchBox() {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Awaited<ReturnType<typeof api.kbSearch>> | null>(null);
  const { run, busy } = useAction();
  return (
    <aside className="xl:sticky xl:top-[84px] xl:self-start">
      <Card title={t("kb.test")}>
        <form className="flex gap-2" role="search" onSubmit={async (e) => { e.preventDefault(); if (q.trim()) setRes((await run(() => api.kbSearch(q))) ?? null); }}>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("kb.testPh")} aria-label={t("kb.test")} />
          <button className="btn" disabled={busy} aria-label={t("search")}><Icon name="search" className="h-4 w-4" /></button>
        </form>
        {res && (
          <div className="mt-4 flex flex-col gap-2" aria-live="polite">
            {res.conflicts.length > 0 && <div className="banner banner-danger text-[12px]">{t("kb.conflict")}</div>}
            {res.hits.length === 0 ? <Empty /> : res.hits.map((h, i) => (
              <div key={i} className="rounded-[10px] border border-[var(--color-line)] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-[13px] font-medium">{h.title}</span><span className="mono text-[11px] text-[var(--color-ink-3)]">{h.score.toFixed(2)}</span></div>
                <div className="mt-0.5 text-[11px] text-[var(--color-ink-3)]">{tv("cat", h.category)} · v{h.version}</div>
                <p className="mb-0 mt-1.5 line-clamp-4 text-[12px] text-[var(--color-ink-2)]">{h.content}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </aside>
  );
}
