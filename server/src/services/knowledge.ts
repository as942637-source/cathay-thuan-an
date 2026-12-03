import { audit, type Actor, type Ctx } from "./core.js";

export const KB_CATEGORIES = [
  "company", "office", "full_time", "part_time", "commission", "renewal", "part_time_rewards",
  "ranks", "promotion", "training", "licensing", "faq", "interview",
] as const;
/** Categories that describe company rules. The AI may only state them from APPROVED documents. */
export const POLICY_CATEGORIES = new Set(["commission", "renewal", "part_time_rewards", "ranks", "promotion", "licensing", "training"]);

export interface KnowledgeDoc {
  id: string; office_id: string; title: string; category: string; topic_key: string | null; language: string;
  document_content: string; source: string | null; version: number; approval_status: "draft" | "pending_review" | "approved" | "archived";
  approved_by: string | null; approved_at: string | null; created_by: string | null; created_at: string; updated_at: string;
}

/** Lower-case and strip Vietnamese diacritics so "thu nhập" matches "thu nhap". */
export function fold(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
}

const STOP = new Set(("la va cua co cho cac nhung mot duoc khong voi trong ban minh toi em anh chi thi se da dang nay do khi nhu the nao gi bao nhieu " +
  "what is the a an of to and or for how do does i you can are in on").split(" "));

export function tokenize(s: string): string[] {
  const f = fold(s);
  const words = f.match(/[a-z0-9]+/g) ?? [];
  const cjk = f.match(/[㐀-鿿]/g) ?? [];
  // Chinese has no spaces: use character bigrams.
  const bigrams: string[] = [];
  const cjkRuns = f.match(/[㐀-鿿]+/g) ?? [];
  for (const run of cjkRuns) for (let i = 0; i < run.length - 1; i++) bigrams.push(run.slice(i, i + 2));
  const viBigrams: string[] = [];
  const ws = words.filter((w) => !STOP.has(w));
  for (let i = 0; i < ws.length - 1; i++) viBigrams.push(ws[i] + "_" + ws[i + 1]);
  return [...ws, ...viBigrams, ...bigrams, ...(bigrams.length ? [] : cjk)];
}

export function chunk(text: string, max = 900): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (const p of paras) {
    if ((cur + "\n\n" + p).length > max && cur) { out.push(cur); cur = p; } else cur = cur ? cur + "\n\n" + p : p;
  }
  if (cur) out.push(cur);
  return out.length ? out : [text.slice(0, max)];
}

async function reindex(ctx: Ctx, docId: string, title: string, content: string) {
  await ctx.db.query(`DELETE FROM knowledge_chunks WHERE document_id=$1`, [docId]);
  const parts = chunk(content);
  for (let i = 0; i < parts.length; i++) {
    await ctx.db.query(`INSERT INTO knowledge_chunks(document_id, chunk_index, content, search_text) VALUES ($1,$2,$3,$4)`,
      [docId, i, parts[i], fold(title + "\n" + parts[i])]);
  }
}

export async function createDoc(
  ctx: Ctx, d: { title: string; category: string; topic_key?: string | null; language: string; document_content: string; source?: string | null;
                 approval_status?: KnowledgeDoc["approval_status"] }, actor: Actor, userId: string | null,
): Promise<KnowledgeDoc> {
  if (!(KB_CATEGORIES as readonly string[]).includes(d.category)) throw new Error("invalid category");
  const status = d.approval_status ?? "draft";
  const r = (await ctx.db.query<KnowledgeDoc>(
    `INSERT INTO knowledge_documents(office_id, title, category, topic_key, language, document_content, source, approval_status, created_by,
       approved_by, approved_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [ctx.office.id, d.title, d.category, d.topic_key || null, d.language, d.document_content, d.source ?? null, status, userId,
     status === "approved" ? userId : null, status === "approved" ? new Date() : null])).rows[0];
  await ctx.db.query(`INSERT INTO knowledge_document_versions(document_id, version, title, document_content, approval_status, changed_by) VALUES ($1,1,$2,$3,$4,$5)`,
    [r.id, r.title, r.document_content, status, userId]);
  await reindex(ctx, r.id, r.title, r.document_content);
  await audit(ctx.db, { officeId: ctx.office.id, action: "knowledge_created", actor, details: { document_id: r.id, title: r.title, status } });
  return r;
}

/** Any content edit creates a new version and sends an approved document back to review. */
export async function updateDoc(ctx: Ctx, id: string, patch: Partial<Pick<KnowledgeDoc, "title" | "category" | "topic_key" | "language" | "document_content" | "source">>, userId: string) {
  const cur = await getDoc(ctx, id);
  if (!cur) throw new Error("not found");
  const next = { ...cur, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) } as KnowledgeDoc;
  const contentChanged = next.document_content !== cur.document_content || next.title !== cur.title;
  const version = contentChanged ? cur.version + 1 : cur.version;
  const status = contentChanged && cur.approval_status === "approved" ? "pending_review" : cur.approval_status;
  const r = (await ctx.db.query<KnowledgeDoc>(
    `UPDATE knowledge_documents SET title=$2, category=$3, topic_key=$4, language=$5, document_content=$6, source=$7, version=$8,
       approval_status=$9, approved_by=CASE WHEN $9='approved' THEN approved_by ELSE NULL END,
       approved_at=CASE WHEN $9='approved' THEN approved_at ELSE NULL END, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, next.title, next.category, next.topic_key || null, next.language, next.document_content, next.source, version, status])).rows[0];
  if (contentChanged) {
    await ctx.db.query(`INSERT INTO knowledge_document_versions(document_id, version, title, document_content, approval_status, changed_by) VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, version, r.title, r.document_content, status, userId]);
    await reindex(ctx, id, r.title, r.document_content);
  }
  await audit(ctx.db, { officeId: ctx.office.id, action: "knowledge_updated", actor: `user:${userId}`, details: { document_id: id, version, status } });
  return r;
}

export async function setDocStatus(ctx: Ctx, id: string, status: KnowledgeDoc["approval_status"], userId: string) {
  const r = (await ctx.db.query<KnowledgeDoc>(
    `UPDATE knowledge_documents SET approval_status=$2,
       approved_by=CASE WHEN $2='approved' THEN $3::uuid ELSE NULL END,
       approved_at=CASE WHEN $2='approved' THEN now() ELSE NULL END, updated_at=now()
     WHERE id=$1 AND office_id=$4 RETURNING *`, [id, status, userId, ctx.office.id])).rows[0];
  if (!r) throw new Error("not found");
  await audit(ctx.db, { officeId: ctx.office.id, action: `knowledge_${status}`, actor: `user:${userId}`, details: { document_id: id, version: r.version } });
  return r;
}

export async function deleteDoc(ctx: Ctx, id: string, userId: string) {
  const r = await ctx.db.query(`DELETE FROM knowledge_documents WHERE id=$1 AND office_id=$2 RETURNING title`, [id, ctx.office.id]);
  if (r.rows[0]) await audit(ctx.db, { officeId: ctx.office.id, action: "knowledge_deleted", actor: `user:${userId}`, details: { document_id: id, title: r.rows[0].title } });
  return !!r.rows[0];
}

export async function getDoc(ctx: Ctx, id: string) {
  return (await ctx.db.query<KnowledgeDoc>(`SELECT * FROM knowledge_documents WHERE id=$1 AND office_id=$2`, [id, ctx.office.id])).rows[0] ?? null;
}

/** Approved documents that share a topic_key and language but say different things. */
export async function findConflicts(ctx: Ctx): Promise<{ topic_key: string; language: string; documents: { id: string; title: string; version: number }[] }[]> {
  const r = await ctx.db.query<{ topic_key: string; language: string; docs: any }>(
    `SELECT topic_key, language, json_agg(json_build_object('id', id, 'title', title, 'version', version)) AS docs
       FROM knowledge_documents
      WHERE office_id=$1 AND approval_status='approved' AND topic_key IS NOT NULL
      GROUP BY topic_key, language
     HAVING count(DISTINCT md5(document_content)) > 1`, [ctx.office.id]);
  return r.rows.map((x) => ({ topic_key: x.topic_key, language: x.language, documents: typeof x.docs === "string" ? JSON.parse(x.docs) : x.docs }));
}

export interface SearchHit {
  document_id: string; title: string; category: string; version: number; language: string; topic_key: string | null;
  content: string; score: number;
}

/**
 * Retrieval: BM25 over approved chunks (diacritic-folded, Chinese bigrams).
 * Only APPROVED documents are ever returned to the agent. Results whose topic is in conflict are
 * withheld and reported, so the agent stops instead of choosing one version.
 */
export async function searchKnowledge(ctx: Ctx, query: string, opts: { language?: string; category?: string; limit?: number } = {}) {
  const params: unknown[] = [ctx.office.id];
  let where = `d.office_id=$1 AND d.approval_status='approved'`;
  if (opts.category) { params.push(opts.category); where += ` AND d.category=$${params.length}`; }
  const rows = (await ctx.db.query<{ document_id: string; title: string; category: string; version: number; language: string; topic_key: string | null; content: string; search_text: string }>(
    `SELECT c.document_id, d.title, d.category, d.version, d.language, d.topic_key, c.content, c.search_text
       FROM knowledge_chunks c JOIN knowledge_documents d ON d.id=c.document_id WHERE ${where}`, params)).rows;

  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !rows.length) return { hits: [] as SearchHit[], conflicts: [] as string[] };
  const docsTokens = rows.map((r) => tokenize(r.search_text));
  const N = rows.length;
  const avgdl = docsTokens.reduce((s, t) => s + t.length, 0) / N;
  const df = new Map<string, number>();
  for (const toks of docsTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
  const k1 = 1.4, b = 0.75;
  const scored = rows.map((r, i) => {
    const toks = docsTokens[i];
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of qTerms) {
      const f = tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks.length) / avgdl));
    }
    // Prefer the candidate's language; "all" documents are neutral.
    if (opts.language && r.language === opts.language) score *= 1.15;
    return { ...r, score };
  }).filter((r) => r.score > 0.5).sort((a, b) => b.score - a.score);

  const conflicts = await findConflicts(ctx);
  const conflictKeys = new Set(conflicts.map((c) => c.topic_key));
  const blocked = new Set<string>();
  const hits: SearchHit[] = [];
  const seen = new Set<string>();
  for (const s of scored) {
    if (s.topic_key && conflictKeys.has(s.topic_key)) { blocked.add(s.topic_key); continue; }
    const key = s.document_id + ":" + s.content.slice(0, 40);
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ document_id: s.document_id, title: s.title, category: s.category, version: s.version, language: s.language, topic_key: s.topic_key, content: s.content, score: +s.score.toFixed(3) });
    if (hits.length >= (opts.limit ?? 4)) break;
  }
  return { hits, conflicts: [...blocked] };
}
