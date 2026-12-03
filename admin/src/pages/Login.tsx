import { useState } from "react";
import { api, ApiError, setCsrf } from "../api";
import { getLang, setLangLocal, t } from "../i18n";

export function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [, force] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await api.login(email.trim(), password);
      setCsrf(r.csrf);
      onDone();
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 429 ? "429 — too many attempts" : t("login.failed"));
    } finally { setBusy(false); }
  };

  return (
    <div className="login-bg">
      <div className="login-art">
        <div className="relative z-[1]">
          <div className="eyebrow" style={{ color: "var(--color-gold)" }}>Cathay Life · Thuận An</div>
          <div className="mt-4 font-display text-[44px] font-semibold leading-[1.02] text-white md:text-[58px]">
            Cathay Career <span className="text-[var(--color-gold)]">AI</span>
          </div>
        </div>
        <div className="relative z-[1] hidden max-w-md md:block">
          <div className="mb-4 h-px w-16 bg-[var(--color-gold)]" />
          <p className="font-display text-[22px] leading-snug text-[rgba(250,246,238,.86)]">
            {getLang() === "zh" ? "每一位人才，都值得被認真對待。" : "Mỗi ứng viên đều xứng đáng được lắng nghe tận tâm."}
          </p>
        </div>
      </div>
      <div className="grid place-items-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-[380px] fade-in" aria-labelledby="login-h">
          <div className="mb-8 flex items-center justify-between">
            <div className="eyebrow">{t("login.sub")}</div>
            <div className="seg" role="group" aria-label="Language">
              {(["vi", "zh"] as const).map((l) => (
                <button key={l} type="button" aria-pressed={getLang() === l} onClick={() => { setLangLocal(l); force((x) => x + 1); }}>{l === "vi" ? "VI" : "中文"}</button>
              ))}
            </div>
          </div>
          <h1 id="login-h" className="page-title mb-6">{t("login.title")}</h1>
          <div className="flex flex-col gap-4">
            <label className="field"><span>{t("login.email")}</span>
              <input className="input h-11" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </label>
            <label className="field"><span>{t("login.password")}</span>
              <input className="input h-11" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {err && <div className="banner banner-danger" role="alert">{err}</div>}
            <button className="btn btn-primary btn-lg mt-2 w-full" disabled={busy}>{busy ? t("loading") : t("login.submit")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
