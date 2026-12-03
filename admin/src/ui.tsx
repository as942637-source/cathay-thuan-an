import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { errMsg, type Me } from "./api";
import { href, onLinkClick } from "./router";
import { t, tv } from "./i18n";

/* ------------------------------------------------------------------ app context */
export interface AppCtx { me: Me; isAdmin: boolean; lang: "vi" | "zh"; setLang: (l: "vi" | "zh") => void; refreshBadges: () => void }
export const App = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(App);

/* ------------------------------------------------------------------ toasts */
type Toast = { id: number; text: string; kind: "ok" | "error" };
const ToastCtx = createContext<(text: string, kind?: "ok" | "error") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-3), { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === "error" ? 6500 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
        {items.map((i) => (
          <div key={i.id} className={`toast ${i.kind === "error" ? "toast-error" : ""}`} role={i.kind === "error" ? "alert" : undefined}>
            <span aria-hidden="true">{i.kind === "error" ? "!" : "✓"}</span><span>{i.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Wraps an async action: shows a toast on success/failure and returns the result (or undefined). */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, okText?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await fn();
      if (okText) toast(okText);
      return r;
    } catch (e) {
      toast(`${t("error")}: ${errMsg(e)}`, "error");
      return undefined;
    } finally { setBusy(false); }
  }, [toast]);
  return { run, busy };
}

/* ------------------------------------------------------------------ data loading */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const seq = useRef(0);
  const reload = useCallback(async (silent = false) => {
    const n = ++seq.current;
    if (!silent) setLoading(true);
    try {
      const d = await fn();
      if (n === seq.current) { setData(d); setError(null); }
    } catch (e) {
      if (n === seq.current) setError(errMsg(e));
    } finally { if (n === seq.current) setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("loading")}>
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton h-11" style={{ opacity: 1 - i * 0.15 }} />)}
    </div>
  );
}
export function Empty({ text, icon = "inbox" }: { text?: string; icon?: IconName }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-[var(--color-ink-3)]">
      <Icon name={icon} className="h-7 w-7 opacity-60" />
      <p className="text-[13px]">{text ?? t("empty")}</p>
    </div>
  );
}
export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="banner banner-danger" role="alert">
      <span>{t("error")}: {error}</span>
      {onRetry && <button className="btn btn-sm ml-auto" onClick={onRetry}>{t("refresh")}</button>}
    </div>
  );
}
/** Standard loading/error/data switch. */
export function Async<T>({ s, children, rows }: { s: { data: T | null; error: string | null; loading: boolean; reload: () => void }; children: (d: T) => ReactNode; rows?: number }) {
  if (s.error && !s.data) return <ErrorBox error={s.error} onRetry={() => s.reload()} />;
  if (!s.data) return <Loading rows={rows} />;
  return <>{children(s.data)}</>;
}

/* ------------------------------------------------------------------ layout bits */
export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 fade-in">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
export function Card({ title, actions, children, className = "", pad = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          {typeof title === "string" ? <h2 className="card-title">{title}</h2> : title}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={pad ? "card-pad" : ""}>{children}</div>
    </section>
  );
}
export function A({ to, children, className, ...rest }: { to: string; children: ReactNode; className?: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href(to)} onClick={onLinkClick} className={className} {...rest}>{children}</a>;
}
export function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span>{label}</span>{children}</label>;
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!checked)} />;
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.l}</button>)}
    </div>
  );
}

/** Native <dialog> modal. */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`dialog ${wide ? "dialog-wide" : ""}`} onClose={onClose} onCancel={onClose} aria-label={title}>
      {open && (
        <div className="flex max-h-[calc(100vh-40px)] flex-col">
          <div className="card-head">
            <h2 className="card-title">{title}</h2>
            <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label={t("close")}><Icon name="x" className="h-4 w-4" /></button>
          </div>
          <div className="card-pad overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/* ------------------------------------------------------------------ chips */
const STAGE_TONE: Record<string, string> = {
  new_lead: "chip-info", ai_engaged: "chip-info", interested: "chip-gold", interview_scheduled: "chip-gold", interview_completed: "chip-gold",
  exam_preparation: "chip-ok", license_obtained: "chip-ok", onboarding: "chip-ok", joined: "chip-emerald",
  not_interested: "chip-outline", follow_up_later: "chip-warn", disqualified: "chip-outline", withdrawn: "chip-outline",
};
export const StageChip = ({ stage }: { stage: string }) => <span className={`chip ${STAGE_TONE[stage] ?? ""}`}>{tv("stage", stage)}</span>;
export function ConsentChip({ status }: { status: string }) {
  const tone = status === "granted" ? "chip-ok" : status === "withdrawn" ? "chip-danger" : "chip-warn";
  return <span className={`chip chip-dot ${tone}`}>{tv("consent", status)}</span>;
}
export function ModeChip({ mode }: { mode: string | null }) {
  if (!mode) return null;
  const tone = mode === "ai" ? "chip-ok" : mode === "human" ? "chip-info" : "chip-danger";
  return <span className={`chip chip-dot ${tone}`}>{tv("mode", mode)}</span>;
}
export function DeliveryChip({ status, error }: { status: string | null; error?: string | null }) {
  if (!status) return null;
  const tone = status === "sent" || status === "stored" ? "chip-ok" : status === "mock" ? "chip-gold" : status === "failed" ? "chip-danger" : "chip-warn";
  return <span className={`chip ${tone}`} title={error ?? undefined}>{tv("delivery", status)}{error ? ` · ${error.slice(0, 60)}` : ""}</span>;
}
export function ZaloChip({ status, error }: { status: string; error?: string | null }) {
  const tone = status === "sent" ? "chip-ok" : status === "failed" ? "chip-danger" : status === "mock" ? "chip-gold" : "chip-outline";
  return <span className={`chip ${tone}`} title={error ?? undefined}>{tv("zalo", status)}</span>;
}
export function IntChip({ status }: { status: string }) {
  const tone = status === "confirmed" ? "chip-ok" : status === "requested" ? "chip-warn" : status === "completed" ? "chip-emerald" : status === "cancelled" || status === "no_show" ? "chip-danger" : "chip-info";
  return <span className={`chip chip-dot ${tone}`}>{tv("int", status)}</span>;
}
export function KbChip({ status }: { status: string }) {
  const tone = status === "approved" ? "chip-ok" : status === "pending_review" ? "chip-warn" : status === "archived" ? "chip-outline" : "chip-info";
  return <span className={`chip chip-dot ${tone}`}>{tv("kbs", status)}</span>;
}

/* ------------------------------------------------------------------ icons (1.5px stroke, 24 grid) */
const P: Record<string, string> = {
  dashboard: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z",
  users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.85M15.5 3.2a3.5 3.5 0 0 1 0 6.6",
  chat: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  calendar: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7",
  megaphone: "M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 9a4 4 0 0 1 0 6M19.5 6.5a7.5 7.5 0 0 1 0 11",
  library: "M5 4h3v16H5zM10 4h3v16h-3zM15.5 4.5l3-.8 3.6 15.6-3 .8z",
  bolt: "M13 3 5 14h6l-1 7 8-11h-6z",
  chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3M20 16V6",
  cog: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 14.4H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 4V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.1a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  x: "M6 6l12 12M18 6 6 18",
  inbox: "M3 13h5l2 3h4l2-3h5M5 5h14l2 8v6H3v-6z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  copy: "M8 8h12v12H8zM4 16V4h12",
  download: "M12 4v12M7 11l5 5 5-5M4 20h16",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  hand: "M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-4.6-2.2L2.6 15.6a1.5 1.5 0 0 1 2.3-1.9L8 16.5",
  bot: "M12 3v3M6 8h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM9 13h.01M15 13h.01M2 13v2M22 13v2",
  send: "M4 12 20 4l-6 16-3-7z",
  alert: "M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  check: "M5 12.5l4.5 4.5L19 7",
  kanban: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  play: "M7 4v16l13-8z",
  trash: "M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
};
export type IconName = keyof typeof P;
export function Icon({ name, className = "h-[18px] w-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

/* ------------------------------------------------------------------ copy button */
export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn btn-sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch {
        const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
      }
      setDone(true); setTimeout(() => setDone(false), 1500);
    }}>
      <Icon name={done ? "check" : "copy"} className="h-3.5 w-3.5" />{done ? t("copied") : t("copy")}
    </button>
  );
}

export const displayName = (n: string | null | undefined) => (n && n.trim() ? n : t("anonymous"));
