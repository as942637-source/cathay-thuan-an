import { useEffect, useState } from "react";

/** Tiny pathname router under /admin/. */
const BASE = "/admin";

export function currentPath(): string {
  const p = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : location.pathname;
  return p.replace(/\/+$/, "") || "/dashboard";
}

const listeners = new Set<() => void>();
export function navigate(to: string, replace = false) {
  const url = BASE + to;
  if (replace) history.replaceState(null, "", url); else history.pushState(null, "", url);
  listeners.forEach((l) => l());
  window.scrollTo({ top: 0 });
}
window.addEventListener("popstate", () => listeners.forEach((l) => l()));

export function usePath(): string {
  const [p, setP] = useState(currentPath());
  useEffect(() => {
    const l = () => setP(currentPath());
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return p;
}

export const href = (to: string) => BASE + to;

/** Click handler for plain <a href> links: SPA navigation unless modified click. */
export function onLinkClick(e: React.MouseEvent<HTMLAnchorElement>) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.currentTarget;
  if (a.target === "_blank" || !a.pathname.startsWith(BASE)) return;
  e.preventDefault();
  navigate(a.pathname.slice(BASE.length) + a.search);
}
