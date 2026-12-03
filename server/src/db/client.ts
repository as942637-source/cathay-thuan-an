import { readdirSync, readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../lib/config.js";

/**
 * One tiny interface over two drivers:
 *  - `pg` when DATABASE_URL is set (Supabase / any PostgreSQL) — production;
 *  - PGlite (Postgres compiled to WASM, persisted in DATA_DIR) — zero-setup local dev and tests.
 * Both speak real PostgreSQL SQL, so the same migrations and queries run everywhere.
 */
export interface Queryable {
  query<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}
export interface Db extends Queryable {
  /** Run a multi-statement SQL script (migrations). */
  exec(sql: string): Promise<void>;
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  driver: "pg" | "pglite";
}

let instance: Db | null = null;

export async function getDb(): Promise<Db> {
  if (instance) return instance;
  instance = config.databaseUrl ? await openPg(config.databaseUrl) : await openPglite(config.dataDir);
  return instance;
}

/** For tests: open a database at an explicit location (":memory:" allowed). */
export async function openDb(opts: { url?: string; dataDir?: string }): Promise<Db> {
  instance = opts.url ? await openPg(opts.url) : await openPglite(opts.dataDir ?? "memory://");
  return instance;
}

async function openPg(url: string): Promise<Db> {
  const pg = (await import("pg")).default;
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url) || url.includes("host=/");
  const pool = new pg.Pool({
    connectionString: url,
    max: 10,
    ssl: config.databaseSsl && !isLocal ? { rejectUnauthorized: false } : undefined,
  });
  return {
    driver: "pg",
    query: async (sql, params) => {
      const r = await pool.query(sql, params as any[]);
      return { rows: r.rows };
    },
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const out = await fn({ query: async (s, p) => ({ rows: (await client.query(s, p as any[])).rows }) });
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    exec: async (sql) => { await pool.query(sql); },
    close: () => pool.end(),
  };
}

async function openPglite(dir: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (!dir.startsWith("memory://")) mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  // PGlite is single-connection: serialise transactions so they never interleave.
  let chain: Promise<unknown> = Promise.resolve();
  return {
    driver: "pglite",
    query: async (sql, params) => {
      const r = await db.query(sql, params as any[]);
      return { rows: r.rows as any[] };
    },
    tx: (fn) => {
      const run = chain.then(() =>
        db.transaction(async (t) => fn({ query: async (s, p) => ({ rows: (await t.query(s, p as any[])).rows as any[] }) })),
      );
      chain = run.catch(() => undefined);
      return run;
    },
    exec: async (sql) => { await db.exec(sql); },
    close: () => db.close(),
  };
}

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "migrations");

export async function migrate(db: Db): Promise<string[]> {
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await db.query<{ name: string }>(`SELECT name FROM schema_migrations`)).rows.map((r) => r.name));
  // In the compiled build the .sql files are copied next to dist/db (see build:server); fall back to src.
  let dir = migrationsDir;
  try { readdirSync(dir); } catch { dir = path.resolve(migrationsDir, "../../../src/db/migrations"); }
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = readFileSync(path.join(dir, f), "utf8");
    // Each migration file runs as one script inside its own transaction.
    await db.exec(`BEGIN;\n${sql}\nINSERT INTO schema_migrations(name) VALUES ('${f.replace(/'/g, "")}');\nCOMMIT;`).catch(async (e) => {
      await db.exec("ROLLBACK").catch(() => undefined);
      throw new Error(`Migration ${f} failed: ${e.message}`);
    });
    applied.push(f);
  }
  return applied;
}
