import { StrictMode, useCallback, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { api, setCsrf, setUnauthorizedHandler, type Me } from "./api";
import { getLang, setLangLocal, t, type UiLang } from "./i18n";
import { href, navigate, onLinkClick, usePath } from "./router";
import { App, Icon, Seg, ToastProvider, type IconName, useToast } from "./ui";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Candidates } from "./pages/Candidates";
import { CandidateProfile } from "./pages/CandidateProfile";
import { Conversations } from "./pages/Conversations";
import { Interviews } from "./pages/Interviews";
import { Training } from "./pages/Training";
import { Campaigns } from "./pages/Campaigns";
import { Knowledge } from "./pages/Knowledge";
import { Automation } from "./pages/Automation";
import { Analytics } from "./pages/Analytics";
import { Settings } from "./pages/Settings";

type NavItem = { to: string; key: string; icon: IconName; admin?: boolean; badge?: "waiting_human" | "pending_interviews" };
const NAV: NavItem[] = [
  { to: "/dashboard", key: "nav.dashboard", icon: "dashboard" },
  { to: "/candidates", key: "nav.candidates", icon: "users" },
  { to: "/conversations", key: "nav.conversations", icon: "chat", badge: "waiting_human" },
  { to: "/interviews", key: "nav.interviews", icon: "calendar", badge: "pending_interviews" },
  { to: "/training", key: "nav.training", icon: "book" },
  { to: "/campaigns", key: "nav.campaigns", icon: "megaphone" },
  { to: "/knowledge", key: "nav.knowledge", icon: "library", admin: true },
  { to: "/automation", key: "nav.automation", icon: "bolt", admin: true },
  { to: "/analytics", key: "nav.analytics", icon: "chart", admin: true },
  { to: "/settings", key: "nav.settings", icon: "cog", admin: true },
];
const MOBILE_PRIMARY = ["/dashboard", "/candidates", "/conversations", "/interviews"];

function Root() {
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<"loading" | "anon" | "authed">("loading");
  const [lang, setLangState] = useState<UiLang>(getLang());

  const loadMe = useCallback(async () => {
    try {
      const m = await api.me();
      setCsrf(m.csrf); setMe(m); setState("authed");
      if (m.user.ui_language && m.user.ui_language !== getLang() && !localStorage.getItem("cca-admin-lang")) {
        setLangLocal(m.user.ui_language); setLangState(m.user.ui_language);
      }
    } catch { setState("anon"); }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { setMe(null); setState("anon"); });
    void loadMe();
  }, [loadMe]);

  if (state === "loading") {
    return <div className="grid h-full place-items-center"><div className="font-display text-2xl text-[var(--color-emerald-900)]">Cathay Career <span className="text-[var(--color-gold-deep)]">AI</span></div></div>;
  }
  if (state === "anon" || !me) return <Login onDone={loadMe} />;
  return <Shell me={me} lang={lang} setLangState={setLangState} onLogout={() => { setMe(null); setState("anon"); }} />;
}

function Shell({ me, lang, setLangState, onLogout }: { me: Me; lang: UiLang; setLangState: (l: UiLang) => void; onLogout: () => void }) {
  const path = usePath();
  const toast = useToast();
  const isAdmin = me.user.role === "super_admin";
  const [badges, setBadges] = useState<{ waiting_human: number; pending_interviews: number }>({ waiting_human: 0, pending_interviews: 0 });
  const [more, setMore] = useState(false);

  const refreshBadges = useCallback(() => {
    api.overview().then((o) => setBadges({ waiting_human: o.kpi.waiting_human ?? 0, pending_interviews: o.kpi.pending_interviews ?? 0 })).catch(() => {});
  }, []);
  useEffect(() => { refreshBadges(); const id = setInterval(refreshBadges, 30000); return () => clearInterval(id); }, [refreshBadges]);
  useEffect(() => { setMore(false); }, [path]);
  useEffect(() => { if (path === "/" || path === "") navigate("/dashboard", true); }, [path]);

  const setLang = (l: UiLang) => {
    setLangLocal(l); setLangState(l);
    api.patchMe({ ui_language: l }).catch(() => {});
  };
  const items = NAV.filter((n) => !n.admin || isAdmin);
  const active = (to: string) => path === to || path.startsWith(to + "/");
  const seg = path.split("/").filter(Boolean);

  let page: ReactNode;
  const guard = (el: ReactNode) => (isAdmin ? el : <Forbidden />);
  switch (seg[0]) {
    case "dashboard": page = <Dashboard />; break;
    case "candidates": page = seg[1] ? <CandidateProfile id={seg[1]} key={seg[1]} /> : <Candidates />; break;
    case "conversations": page = <Conversations id={seg[1]} />; break;
    case "interviews": page = <Interviews />; break;
    case "training": page = <Training />; break;
    case "campaigns": page = <Campaigns />; break;
    case "knowledge": page = guard(<Knowledge />); break;
    case "automation": page = guard(<Automation />); break;
    case "analytics": page = guard(<Analytics />); break;
    case "settings": page = guard(<Settings />); break;
    default: page = <Dashboard />;
  }

  const logout = async () => {
    try { await api.logout(); } catch { /* session may already be gone */ }
    toast(t("logout"));
    onLogout();
  };

  const badgeOf = (n: NavItem) => (n.badge ? badges[n.badge] : 0);
  const primary = items.filter((n) => MOBILE_PRIMARY.includes(n.to));
  const secondary = items.filter((n) => !MOBILE_PRIMARY.includes(n.to));

  return (
    <App.Provider value={{ me, isAdmin, lang, setLang, refreshBadges }}>
      <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
      <div className="shell" key={lang}>
        <aside className="sidebar" aria-label="Sidebar">
          <div className="brand">
            <div className="brand-mark">Cathay Career <em>AI</em></div>
            <div className="brand-sub">{t("office")}</div>
          </div>
          <nav className="nav" aria-label="Main">
            {items.map((n) => (
              <a key={n.to} href={href(n.to)} onClick={onLinkClick} aria-current={active(n.to) ? "page" : undefined}>
                <Icon name={n.icon} />{t(n.key)}
                {badgeOf(n) > 0 && <span className="badge" aria-label={`${badgeOf(n)}`}>{badgeOf(n)}</span>}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            <div className="mb-3 flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-full border border-[rgba(201,169,110,.5)] font-display text-[17px] text-[var(--color-gold)]">
                {(me.user.display_name || me.user.email).slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] text-white">{me.user.display_name}</div>
                <div className="truncate text-[11px] text-[rgba(223,232,227,.6)]">{t(`r.${me.user.role}`)}</div>
              </div>
            </div>
            <button className="btn btn-sm w-full border-[rgba(201,169,110,.35)] bg-transparent text-[#e8efe9] hover:bg-[rgba(255,255,255,.06)] hover:text-white" onClick={logout}>
              <Icon name="logout" className="h-4 w-4" />{t("logout")}
            </button>
          </div>
        </aside>

        <div className="main">
          <header className="topbar">
            <div className="font-display text-[19px] font-semibold text-[var(--color-emerald-900)] lg:hidden">Cathay Career <span className="text-[var(--color-gold-deep)]">AI</span></div>
            <div className="ml-auto flex items-center gap-2">
              {me.aiMode === "mock" ? (
                <span className="chip chip-warn chip-dot hidden sm:inline-flex" title="ANTHROPIC_API_KEY">{t("ai.mock")}</span>
              ) : (
                <span className="chip chip-ok chip-dot hidden sm:inline-flex">{t("ai.claude")}</span>
              )}
              <Seg label="Language" value={lang} onChange={setLang} options={[{ v: "vi", l: "VI" }, { v: "zh", l: "中文" }]} />
              <button className="btn btn-ghost btn-sm lg:hidden" onClick={logout} aria-label={t("logout")}><Icon name="logout" className="h-4 w-4" /></button>
            </div>
          </header>
          <main id="main" className="content" tabIndex={-1}>{page}</main>
        </div>

        <nav className="bottom-nav" aria-label="Main (mobile)">
          {primary.map((n) => (
            <a key={n.to} href={href(n.to)} onClick={onLinkClick} aria-current={active(n.to) ? "page" : undefined}>
              <Icon name={n.icon} />{t(n.key)}{badgeOf(n) > 0 && <span className="dot" aria-label={`${badgeOf(n)}`} />}
            </a>
          ))}
          <button type="button" aria-expanded={more} aria-controls="more-sheet" onClick={() => setMore((v) => !v)}>
            <Icon name="more" />{t("nav.more")}
          </button>
        </nav>
        {more && (
          <div id="more-sheet" className="more-sheet lg:hidden fade-in">
            {secondary.map((n) => (
              <a key={n.to} href={href(n.to)} onClick={onLinkClick} aria-current={active(n.to) ? "page" : undefined}><Icon name={n.icon} />{t(n.key)}</a>
            ))}
          </div>
        )}
      </div>
    </App.Provider>
  );
}

function Forbidden() {
  return <div className="banner banner-warn" role="alert">403 — {t("r.super_admin")}</div>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider><Root /></ToastProvider>
  </StrictMode>,
);
