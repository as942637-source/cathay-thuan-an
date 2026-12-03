/** Load the starter knowledge base into an EMPTY office (never overwrites edited documents). */
import { getDb } from "../db/client.js";
import { bootstrap, seedKnowledge } from "../services/bootstrap.js";

const db = await getDb();
const ctx = await bootstrap(db); // bootstrap already seeds when empty
const n = (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM knowledge_documents WHERE office_id=$1`, [ctx.office.id])).rows[0].n;
if (process.argv.includes("--force-append")) await seedKnowledge(ctx);
console.log(`knowledge documents in office: ${n}${process.argv.includes("--force-append") ? " (+ starter set appended)" : ""}`);
await db.close();
