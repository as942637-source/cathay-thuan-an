import { useEffect, useRef, useState } from "react";
import { CHANNELS, api, type Message } from "../api";
import { fmtDateTime, t, tv } from "../i18n";
import { navigate } from "../router";
import { A, Async, ConsentChip, DeliveryChip, Empty, Icon, ModeChip, PageHeader, StageChip, displayName, useAction, useApp, useLoad } from "../ui";

export function Conversations({ id }: { id?: string }) {
  const params = new URLSearchParams(location.search);
  const [mode, setMode] = useState(params.get("mode") ?? "");
  const [channel, setChannel] = useState("");
  const list = useLoad(() => api.conversations({ mode, channel }), [mode, channel]);
  useEffect(() => { const h = setInterval(() => list.reload(true), 10000); return () => clearInterval(h); }, [list.reload]);

  return (
    <>
      <PageHeader eyebrow={t("office")} title={t("conv.title")}>
        <select className="select w-auto" value={mode} onChange={(e) => setMode(e.target.value)} aria-label={t("conv.allModes")}>
          <option value="">{t("conv.allModes")}</option>{["human_requested", "human", "ai"].map((m) => <option key={m} value={m}>{tv("mode", m)}</option>)}
        </select>
        <select className="select w-auto" value={channel} onChange={(e) => setChannel(e.target.value)} aria-label={t("conv.allChannels")}>
          <option value="">{t("conv.allChannels")}</option>{CHANNELS.map((c) => <option key={c} value={c}>{tv("src", c)}</option>)}
        </select>
      </PageHeader>
      <div className="conv-layout" data-has-thread={!!id}>
        <section className="card conv-list-card" aria-label={t("conv.title")}>
          <div className="conv-list flex-1">
            <Async s={list} rows={6}>
              {(d) => {
                // Requests for a human first, then manager-handled, then by recency.
                const order = { human_requested: 0, human: 1, ai: 2 } as const;
                const rows = [...d.conversations].sort((a, b) => order[a.mode] - order[b.mode] || b.updated_at.localeCompare(a.updated_at));
                if (!rows.length) return <Empty />;
                return rows.map((c) => (
                  <A key={c.id} to={`/conversations/${c.id}`} className="conv-item" aria-current={c.id === id ? "true" : undefined}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{displayName(c.full_name)} <span className="mono text-[11px] font-normal text-[var(--color-ink-3)]">{c.candidate_code}</span></span>
                      <span className="flex-none text-[11px] text-[var(--color-ink-3)]">{fmtDateTime(c.updated_at)}</span>
                    </div>
                    <div className="mt-1 truncate text-[12.5px] text-[var(--color-ink-2)]">{c.last_message ?? "—"}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5"><ModeChip mode={c.mode} /><span className="chip chip-outline">{tv("src", c.channel)}</span></div>
                  </A>
                ));
              }}
            </Async>
          </div>
        </section>
        <section className="card thread overflow-hidden" aria-label="Thread">
          {id ? <Thread id={id} key={id} onChanged={() => list.reload(true)} /> : <div className="grid flex-1 place-items-center"><Empty text={t("conv.select")} icon="chat" /></div>}
        </section>
      </div>
    </>
  );
}

function Thread({ id, onChanged }: { id: string; onChanged: () => void }) {
  const { refreshBadges } = useApp();
  const s = useLoad(() => api.conversation(id), [id]);
  const { run, busy } = useAction();
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const count = s.data?.messages.length ?? 0;

  useEffect(() => { const h = setInterval(() => s.reload(true), 4000); return () => clearInterval(h); }, [s.reload]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [count]);

  return (
    <Async s={s} rows={6}>
      {(d) => {
        const conv = d.conversation;
        const after = async () => { await s.reload(true); onChanged(); refreshBadges(); };
        const send = async (e?: React.FormEvent) => {
          e?.preventDefault();
          const v = text.trim(); if (!v) return;
          const r = await run(() => api.sendMessage(conv.id, v));
          if (r) { setText(""); await after(); }
        };
        return (
          <>
            <div className="card-head flex-wrap">
              <div className="min-w-0">
                <A to="/conversations" className="btn btn-ghost btn-sm -ml-2 mb-1 lg:hidden"><Icon name="back" className="h-4 w-4" />{t("back")}</A>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="card-title truncate">{displayName(d.candidate.full_name)}</h2>
                  <span className="mono text-[11.5px] text-[var(--color-ink-3)]">{d.candidate.candidate_code}</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <ModeChip mode={conv.mode} /><span className="chip chip-outline">{tv("src", conv.channel)}</span>
                  <ConsentChip status={d.candidate.consent_status} />{conv.recruitment_stage && <StageChip stage={conv.recruitment_stage} />}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <A to={`/candidates/${d.candidate.id}`} className="btn btn-sm">{t("conv.profile")}</A>
                {conv.mode !== "human" ? (
                  <button className="btn takeover-btn" disabled={busy} onClick={async () => { if (await run(() => api.takeover(conv.id), t("mode.human"))) await after(); }}>
                    <Icon name="hand" className="h-4 w-4" />{t("conv.takeover")}
                  </button>
                ) : (
                  <button className="btn btn-sm" disabled={busy || d.candidate.consent_status !== "granted"} title={d.candidate.consent_status !== "granted" ? tv("consent", d.candidate.consent_status) : undefined}
                    onClick={async () => { if (await run(() => api.returnToAi(conv.id), t("mode.ai"))) await after(); }}>
                    <Icon name="bot" className="h-4 w-4" />{t("conv.return")}
                  </button>
                )}
              </div>
            </div>
            {conv.mode !== "ai" && (
              <div className={`banner ${conv.mode === "human" ? "banner-info" : "banner-danger"} m-3 mb-0`} role="status">
                <Icon name={conv.mode === "human" ? "hand" : "alert"} />
                <span>{t(`conv.modeBanner.${conv.mode}`)}{conv.handoff_reason && <span className="mono ml-2 opacity-75">({conv.handoff_reason})</span>}</span>
              </div>
            )}
            <div className="msgs" ref={box} aria-live="polite" aria-label="Messages">
              {d.messages.length === 0 && <Empty />}
              {d.messages.map((m) => <Bubble key={m.id} m={m} />)}
            </div>
            <form className="composer" onSubmit={send}>
              <label className="sr-only" htmlFor="composer">{t("conv.composer")}</label>
              <div className="flex-1">
                <textarea id="composer" className="textarea" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder={t("conv.composer")}
                  onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(); }} />
                {conv.mode === "ai" && <div className="mt-1 text-[11px] text-[var(--color-ink-3)]">{t("conv.sendHint")}</div>}
              </div>
              <button className="btn btn-primary h-11" disabled={busy || !text.trim()}><Icon name="send" className="h-4 w-4" />{t("conv.send")}</button>
            </form>
          </>
        );
      }}
    </Async>
  );
}

function Bubble({ m }: { m: Message }) {
  if (m.role === "system") return <div className="msg msg-system">{m.content}</div>;
  const end = m.role !== "candidate";
  return (
    <div className={end ? "msg-wrap-end" : "msg-wrap-start"}>
      <div className="mb-1 text-[10.5px] uppercase tracking-[.12em] text-[var(--color-ink-3)]">{t(`role.${m.role}`)} · {fmtDateTime(m.created_at)}</div>
      <div className={`msg msg-${m.role}`}>{m.content}</div>
      {(m.role !== "candidate" && m.delivery_status) || (m.knowledge_refs && m.knowledge_refs.length) ? (
        <div className="msg-meta">
          {m.role !== "candidate" && <DeliveryChip status={m.delivery_status} error={m.delivery_error} />}
          {m.knowledge_refs?.map((r) => <span key={r.documentId} className="chip chip-outline" title={t("conv.refs")}><Icon name="library" className="h-3 w-3" />{r.title} · v{r.version}</span>)}
        </div>
      ) : null}
    </div>
  );
}

export const goConv = (id: string) => navigate(`/conversations/${id}`);
