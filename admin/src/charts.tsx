import { useMemo, useState } from "react";
import { fmtNum, getLang, t } from "./i18n";

type Pt = { day: string; leads: number; full_time: number; part_time: number };

/** Fill missing days with zeros so the x axis is continuous. */
export function fillDays(series: Pt[], days: number, end = new Date()): Pt[] {
  const map = new Map(series.map((s) => [s.day, s]));
  const out: Pt[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000);
    const key = new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10); // Asia/Ho_Chi_Minh
    out.push(map.get(key) ?? { day: key, leads: 0, full_time: 0, part_time: 0 });
  }
  return out;
}

const SERIES = [
  { k: "leads" as const, color: "#0B3D2E", label: () => t("kpi.total_leads"), width: 2 },
  { k: "full_time" as const, color: "#B8955A", label: () => t("wt.full_time"), width: 1.5 },
  { k: "part_time" as const, color: "#6f9a85", label: () => t("wt.part_time"), width: 1.5 },
];

/** Line/area chart in plain SVG with hover readout. */
export function TrendChart({ data, height = 220, width = 720 }: { data: Pt[]; height?: number; width?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = width, H = height, L = 34, R = 24, T = 14, B = 26;
  const max = Math.max(4, ...data.map((d) => d.leads));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i: number) => L + (data.length <= 1 ? 0 : (i * (W - L - R)) / (data.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / nice);
  const paths = useMemo(() => SERIES.map((s) => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[s.k]).toFixed(1)}`).join("")), [data, nice]);
  const area = data.length ? `${paths[0]}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : "";
  const fmtDay = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const every = Math.ceil(data.length / 7);
  const total = data.reduce((a, d) => a + d.leads, 0);
  return (
    <figure className="m-0">
      <figcaption className="sr-only">{t("dash.trend")}: {total}</figcaption>
      <div className="mb-3 flex flex-wrap gap-4 text-[12px] text-[var(--color-ink-2)]">
        {SERIES.map((s) => (
          <span key={s.k} className="inline-flex items-center gap-2"><i className="inline-block h-[2px] w-4" style={{ background: s.color }} />{s.label()}</span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${t("dash.trend")} — ${total}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - L) / (W - L - R)) * (data.length - 1));
          setHover(i >= 0 && i < data.length ? i : null);
        }}>
        <defs>
          <linearGradient id="areaG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0B3D2E" stopOpacity=".16" /><stop offset="1" stopColor="#0B3D2E" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(nice * f)} y2={y(nice * f)} stroke="#e6dfd0" strokeDasharray={f ? "2 4" : undefined} />
            <text x={L - 8} y={y(nice * f) + 4} textAnchor="end" fontSize="10.5" fill="#7b827d">{nice * f}</text>
          </g>
        ))}
        {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (
          <text key={d.day} x={x(i)} y={H - 6} textAnchor="middle" fontSize="10.5" fill="#7b827d">{fmtDay(d.day)}</text>
        ))}
        <path d={area} fill="url(#areaG)" />
        {SERIES.map((s, j) => <path key={s.k} d={paths[j]} fill="none" stroke={s.color} strokeWidth={s.width} strokeLinejoin="round" strokeLinecap="round" />)}
        {hover != null && data[hover] && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#C9A96E" />
            {SERIES.map((s) => <circle key={s.k} cx={x(hover)} cy={y(data[hover][s.k])} r={3.5} fill="#fff" stroke={s.color} strokeWidth={1.5} />)}
            <g transform={`translate(${Math.min(x(hover) + 10, W - 150)},${T + 4})`}>
              <rect width="138" height="66" rx="8" fill="#1F2421" opacity=".94" />
              <text x="10" y="18" fontSize="11" fill="#C9A96E">{fmtDay(data[hover].day)}</text>
              {SERIES.map((s, j) => <text key={s.k} x="10" y={34 + j * 13} fontSize="10.5" fill="#FAF6EE">{s.label()}: {data[hover][s.k]}</text>)}
            </g>
          </g>
        )}
      </svg>
    </figure>
  );
}

/** Horizontal funnel bars with conversion vs. previous step. */
export function FunnelBars({ steps, compact = false }: { steps: { key: string; value: number }[]; compact?: boolean }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="m-0 flex list-none flex-col gap-[9px] p-0">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].value : null;
        const conv = prev ? Math.round((s.value / prev) * 1000) / 10 : null;
        const w = Math.max(2, (s.value / max) * 100);
        return (
          <li key={s.key} className="grid items-center gap-3" style={{ gridTemplateColumns: compact ? "118px 1fr 44px" : "170px 1fr 56px 64px" }}>
            <span className="truncate text-[12.5px] text-[var(--color-ink-2)]">{t(`fn.${s.key}`)}</span>
            <span className="relative h-[22px] overflow-hidden rounded-[6px] bg-[var(--color-ivory-2)]">
              <span className="absolute inset-y-0 left-0 rounded-[6px] transition-[width] duration-200"
                style={{ width: `${w}%`, background: i === steps.length - 1 ? "#C9A96E" : `rgba(11,61,46,${0.95 - i * 0.08})` }} />
            </span>
            <span className="num text-right text-[17px]">{fmtNum(s.value)}</span>
            {!compact && <span className="text-right text-[11.5px] text-[var(--color-ink-3)]">{i === 0 ? "" : pct(conv)}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Small horizontal bars (for topics/concerns/etc). */
export function MiniBars({ rows }: { rows: { label: string; n: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rows.map((r) => (
        <li key={r.label} className="grid items-center gap-3" style={{ gridTemplateColumns: "minmax(0,1fr) 90px 28px" }}>
          <span className="truncate text-[13px]" title={r.label}>{r.label}</span>
          <span className="h-[6px] rounded bg-[var(--color-ivory-2)]"><span className="block h-full rounded bg-[var(--color-gold-deep)]" style={{ width: `${(r.n / max) * 100}%` }} /></span>
          <span className="num text-right">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

export const pct = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString(getLang() === "zh" ? "zh-TW" : "vi-VN")}%`);
