/**
 * Create or reset an admin account without putting the password in shell history:
 *   npm run admin:create -- --email allen@example.com --name Allen [--role super_admin|office_staff]
 * The password is read from ADMIN_NEW_PASSWORD or prompted on stdin (hidden).
 */
import { createInterface } from "node:readline";
import { getDb } from "../db/client.js";
import { bootstrap } from "../services/bootstrap.js";
import { createUser, type Role } from "../auth/auth.js";
import { hashPassword } from "../lib/crypto.js";

const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const email = arg("email")?.toLowerCase();
const name = arg("name") ?? "Allen";
const role = (arg("role") ?? "super_admin") as Role;
if (!email || !["super_admin", "office_staff"].includes(role)) {
  console.error("usage: npm run admin:create -- --email <email> [--name <name>] [--role super_admin|office_staff]");
  process.exit(1);
}

async function askHidden(q: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  let muted = false;
  out._writeToOutput = (s: string) => { if (!muted) process.stdout.write(s); };
  return new Promise((resolve) => { rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); resolve(a); }); muted = true; });
}

const password = process.env.ADMIN_NEW_PASSWORD ?? (await askHidden("New password (min 10 chars): "));
if (password.length < 10) { console.error("password must be at least 10 characters"); process.exit(1); }

const db = await getDb();
const ctx = await bootstrap(db);
const existing = (await db.query<{ id: string }>(`SELECT id FROM admin_users WHERE office_id=$1 AND lower(email)=$2`, [ctx.office.id, email])).rows[0];
if (existing) {
  await db.query(`UPDATE admin_users SET password_hash=$1, role=$2, display_name=$3, active=true WHERE id=$4`, [await hashPassword(password), role, name, existing.id]);
  await db.query(`DELETE FROM admin_sessions WHERE user_id=$1`, [existing.id]);
  console.log(`updated ${email} (${role}); existing sessions signed out`);
} else {
  await createUser(ctx, { email, password, display_name: name, role });
  console.log(`created ${email} (${role})`);
}
await db.close();
