import "dotenv/config";
import postgres from "postgres";
import { ensureDbReady, FIREBASE_COLLECTIONS, syncCounter } from "../server/db";

type Row = Record<string, unknown> & { id: number };

const postgresUrl = (process.env.POSTGRES_URL || "").trim() || (
  (process.env.DATABASE_URL || "").startsWith("postgres") ? (process.env.DATABASE_URL || "").trim() : ""
);

if (!postgresUrl.startsWith("postgres")) {
  throw new Error("Set POSTGRES_URL to the existing PostgreSQL connection string.");
}

const tables = [
  "users",
  "projects",
  "skills",
  "experiences",
  "certificates",
  "blogPosts",
  "newsletterSubscribers",
  "testimonials",
  "contactSubmissions",
  "ragKnowledgeBase",
  "resumeAssets",
  "chatLogs",
  "resumeAnalyzerLogs",
] as const;

const sql = postgres(postgresUrl, { connect_timeout: 10, prepare: false });

try {
  const db = await ensureDbReady();

  for (const table of tables) {
    const rows = (await sql.unsafe(`select * from "${table}"`)) as Row[];
    if (rows.length === 0) {
      console.log(`[migrate] ${table}: 0 rows`);
      continue;
    }

    const collection = db.collection(table);
    const existing = await collection.get();
    const batchDeletes = db.batch();
    for (const doc of existing.docs) {
      batchDeletes.delete(doc.ref);
    }
    await batchDeletes.commit();

    const batch = db.batch();
    for (const row of rows) {
      batch.set(collection.doc(String(row.id)), row);
    }
    await batch.commit();

    const maxId = Math.max(...rows.map((row) => Number(row.id)));
    await syncCounter(table, maxId);

    console.log(`[migrate] ${table}: copied ${rows.length} rows (max id ${maxId})`);
  }

  console.log(`[migrate] Done. Collections: ${Object.values(FIREBASE_COLLECTIONS).join(", ")}`);
} finally {
  await sql.end({ timeout: 5 });
}
