import { getDb, migrate, type Db } from "../db/client.js";
import { config } from "../lib/config.js";
import { createUser } from "../auth/auth.js";
import { ensureOffice, type Ctx } from "./core.js";
import { ensureRules } from "./automation.js";
import { createDoc } from "./knowledge.js";
import { SEED_DOCS } from "../db/seed-knowledge.js";

export async function bootstrap(db?: Db): Promise<Ctx> {
  const database = db ?? (await getDb());
  const applied = await migrate(database);
  if (applied.length) console.log(`[db] applied migrations: ${applied.join(", ")} (${database.driver})`);
  const office = await ensureOffice(database);
  const ctx: Ctx = { db: database, office };
  await ensureRules(ctx);

  const admins = (await database.query<{ n: number }>(`SELECT count(*)::int AS n FROM admin_users WHERE office_id=$1`, [office.id])).rows[0].n;
  if (admins === 0) {
    if (config.bootstrapAdminEmail && config.bootstrapAdminPassword) {
      await createUser(ctx, { email: config.bootstrapAdminEmail, password: config.bootstrapAdminPassword, display_name: config.bootstrapAdminName, role: "super_admin" });
      console.log(`[auth] created super admin ${config.bootstrapAdminEmail}`);
    } else {
      console.warn("[auth] no admin account yet — set ADMIN_EMAIL and ADMIN_PASSWORD, or run `npm run admin:create`.");
    }
  }
  const docs = (await database.query<{ n: number }>(`SELECT count(*)::int AS n FROM knowledge_documents WHERE office_id=$1`, [office.id])).rows[0].n;
  if (docs === 0) await seedKnowledge(ctx);
  return ctx;
}

export async function seedKnowledge(ctx: Ctx) {
  for (const d of SEED_DOCS) await createDoc(ctx, d, "system", null);
  console.log(`[kb] seeded ${SEED_DOCS.length} starter documents (policy documents are pending review)`);
}
