import { getDb, migrate } from "./client.js";

const db = await getDb();
const applied = await migrate(db);
console.log(applied.length ? `applied: ${applied.join(", ")}` : "database is up to date", `(${db.driver})`);
await db.close();
