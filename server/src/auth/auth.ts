import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { HTTPException } from "hono/http-exception";
import { config } from "../lib/config.js";
import { randomToken, sha256, hashPassword, verifyPassword, safeEqual } from "../lib/crypto.js";
import { clientIp, rateLimit } from "../lib/http.js";
import { audit, type Ctx } from "../services/core.js";

export type Role = "super_admin" | "office_staff";
export interface AdminUser { id: string; office_id: string; email: string; display_name: string; role: Role; ui_language: "vi" | "zh"; zalo_user_id: string | null }

export const SESSION_COOKIE = "cca_session";
const SESSION_HOURS = 12;

declare module "hono" {
  interface ContextVariableMap { user: AdminUser; csrf: string }
}

export async function createUser(ctx: Ctx, u: { email: string; password: string; display_name: string; role: Role; ui_language?: string }) {
  if (u.password.length < 10) throw new Error("password must be at least 10 characters");
  const r = await ctx.db.query<AdminUser>(
    `INSERT INTO admin_users(office_id, email, display_name, password_hash, role, ui_language) VALUES ($1,lower($2),$3,$4,$5,$6)
     RETURNING id, office_id, email, display_name, role, ui_language, zalo_user_id`,
    [ctx.office.id, u.email.trim(), u.display_name, await hashPassword(u.password), u.role, u.ui_language ?? "vi"]);
  return r.rows[0];
}

export async function login(ctx: Ctx, c: Context, email: string, password: string) {
  const ip = clientIp(c);
  if (!rateLimit(`login:${ip}`, config.loginRateLimit, 15 * 60_000) || !rateLimit(`login:${email.toLowerCase()}`, config.loginRateLimit, 15 * 60_000)) {
    throw new HTTPException(429, { message: "too many attempts, try again later" });
  }
  const row = (await ctx.db.query<AdminUser & { password_hash: string; active: boolean }>(
    `SELECT * FROM admin_users WHERE email=lower($1) AND office_id=$2`, [email.trim(), ctx.office.id])).rows[0];
  // Always run a hash comparison so timing does not reveal whether the e-mail exists.
  const ok = row ? await verifyPassword(password, row.password_hash) : (await verifyPassword(password, DUMMY_HASH), false);
  if (!row || !row.active || !ok) {
    await audit(ctx.db, { officeId: ctx.office.id, action: "login_failed", actor: "system", details: { email: email.slice(0, 120) } });
    throw new HTTPException(401, { message: "invalid credentials" });
  }
  const token = randomToken(32), csrf = randomToken(24);
  await ctx.db.query(`INSERT INTO admin_sessions(token_hash, user_id, csrf_token, expires_at) VALUES ($1,$2,$3, now() + make_interval(hours => $4::int))`,
    [sha256(token), row.id, csrf, SESSION_HOURS]);
  await ctx.db.query(`UPDATE admin_users SET last_login_at=now() WHERE id=$1`, [row.id]);
  await ctx.db.query(`DELETE FROM admin_sessions WHERE expires_at < now()`);
  setCookie(c, SESSION_COOKIE, token, { httpOnly: true, secure: config.isProd, sameSite: "Strict", path: "/", maxAge: SESSION_HOURS * 3600 });
  await audit(ctx.db, { officeId: ctx.office.id, action: "login", actor: `user:${row.id}`, details: {} });
  const { password_hash: _ph, active: _a, ...user } = row as any;
  return { user: user as AdminUser, csrf };
}

let DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";
hashPassword("dummy-password").then((h) => (DUMMY_HASH = h));

export async function logout(ctx: Ctx, c: Context) {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await ctx.db.query(`DELETE FROM admin_sessions WHERE token_hash=$1`, [sha256(token)]);
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

/** Session + CSRF check. Mutating requests must echo the session's CSRF token in X-CSRF-Token. */
export function requireAuth(ctx: () => Ctx): MiddlewareHandler {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (!token) throw new HTTPException(401, { message: "not signed in" });
    const row = (await ctx().db.query<AdminUser & { csrf_token: string }>(
      `SELECT u.id, u.office_id, u.email, u.display_name, u.role, u.ui_language, u.zalo_user_id, s.csrf_token
         FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id
        WHERE s.token_hash=$1 AND s.expires_at > now() AND u.active`, [sha256(token)])).rows[0];
    if (!row) throw new HTTPException(401, { message: "session expired" });
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      const sent = c.req.header("x-csrf-token") ?? "";
      if (!safeEqual(sent, row.csrf_token)) throw new HTTPException(403, { message: "csrf token missing or invalid" });
    }
    const { csrf_token, ...user } = row;
    c.set("user", user);
    c.set("csrf", csrf_token);
    await next();
  };
}

export function requireRole(...roles: Role[]): MiddlewareHandler {
  return async (c, next) => {
    if (!roles.includes(c.get("user").role)) throw new HTTPException(403, { message: "insufficient permissions" });
    await next();
  };
}
