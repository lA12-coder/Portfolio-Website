import {
  blogPosts,
  certificates,
  chatLogs,
  contactSubmissions,
  experiences,
  newsletterSubscribers,
  projects,
  ragKnowledgeBase,
  resumeAnalyzerLogs,
  resumeAssets,
  skills,
  testimonials,
  users,
} from "../drizzle/schema";
import { sql } from "drizzle-orm";
import { getDb } from "./db";
import {
  createBackupSpreadsheet,
  getSpreadsheetId,
  googleSheetsConfigured,
  googleSheetsCredentialsConfigured,
  shareSpreadsheet,
} from "./googleSheets";
import {
  SHEET_TABLES,
  clearSheetCache,
  readSheetMeta,
  readSheetTable,
  writeSheetMeta,
  writeSheetSnapshot,
  type SheetTableName,
} from "./sheetsStore";
import { ENV } from "./_core/env";

let sheetsDirty = false;

export function markSheetsDirty() {
  sheetsDirty = true;
  void persistSheetsDirty(true).catch((error) => {
    console.warn("[Sheets] Could not persist fallback-write marker:", error);
  });
}

async function persistSheetsDirty(value: boolean) {
  if (!googleSheetsConfigured()) return;
  const meta = await readSheetMeta();
  meta.pendingNeonRestore = value ? "1" : "0";
  meta.updatedAt = new Date().toISOString();
  await writeSheetMeta(meta);
}

async function shouldRestoreFromSheets() {
  if (sheetsDirty) return true;
  if (!googleSheetsConfigured()) return false;
  const meta = await readSheetMeta();
  return meta.pendingNeonRestore === "1";
}

async function readAllTables() {
  const db = await getDb();
  if (!db) {
    throw new Error("Neon is unavailable, so the Google Sheets backup cannot be refreshed.");
  }

  const [
    userRows,
    projectRows,
    skillRows,
    experienceRows,
    certificateRows,
    blogRows,
    newsletterRows,
    testimonialRows,
    contactRows,
    ragRows,
    resumeRows,
    chatRows,
    analyzerRows,
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(projects),
    db.select().from(skills),
    db.select().from(experiences),
    db.select().from(certificates),
    db.select().from(blogPosts),
    db.select().from(newsletterSubscribers),
    db.select().from(testimonials),
    db.select().from(contactSubmissions),
    db.select().from(ragKnowledgeBase),
    db.select().from(resumeAssets),
    db.select().from(chatLogs),
    db.select().from(resumeAnalyzerLogs),
  ]);

  return {
    users: userRows,
    projects: projectRows,
    skills: skillRows,
    experiences: experienceRows,
    certificates: certificateRows,
    blogPosts: blogRows,
    newsletterSubscribers: newsletterRows,
    testimonials: testimonialRows,
    contactSubmissions: contactRows,
    ragKnowledgeBase: ragRows,
    resumeAssets: resumeRows,
    chatLogs: chatRows,
    resumeAnalyzerLogs: analyzerRows,
  } satisfies Record<SheetTableName, unknown[]>;
}

export async function ensureBackupSpreadsheet() {
  if (getSpreadsheetId()) return getSpreadsheetId();
  if (!googleSheetsCredentialsConfigured()) {
    throw new Error("Set Google Sheets service-account credentials before creating a backup.");
  }

  const created = await createBackupSpreadsheet("Lidet Portfolio Backup");
  process.env.GOOGLE_SHEETS_SPREADSHEET_ID = created.spreadsheetId;

  const shareWith = ENV.adminGoogleEmail || ENV.ownerEmail;
  if (shareWith) {
    await shareSpreadsheet(created.spreadsheetId, shareWith);
  }

  console.log(`[Sheets] Backup spreadsheet: ${created.spreadsheetUrl}`);
  console.log(`[Sheets] Set GOOGLE_SHEETS_SPREADSHEET_ID=${created.spreadsheetId}`);
  return created.spreadsheetId;
}

export async function backupDatabaseToSheets() {
  if (!googleSheetsCredentialsConfigured()) {
    return { ok: false as const, reason: "missing-credentials" };
  }

  await ensureBackupSpreadsheet();
  if (!googleSheetsConfigured()) {
    throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is required for backups.");
  }

  if (await shouldRestoreFromSheets()) {
    await restoreDatabaseFromSheets();
  }

  const snapshot = await readAllTables();
  await writeSheetSnapshot(snapshot as never);
  await persistSheetsDirty(false);
  sheetsDirty = false;
  clearSheetCache();

  const counts = Object.fromEntries(
    (Object.keys(SHEET_TABLES) as SheetTableName[]).map((table) => [table, snapshot[table].length]),
  );
  console.log("[Sheets] Backup complete:", counts);
  return { ok: true as const, spreadsheetId: getSpreadsheetId(), counts };
}

const RESTORE_TABLES = {
  users,
  projects,
  skills,
  experiences,
  certificates,
  blogPosts,
  newsletterSubscribers,
  testimonials,
  contactSubmissions,
  ragKnowledgeBase,
  resumeAssets,
  chatLogs,
  resumeAnalyzerLogs,
} as const;

function quoteIdent(name: string) {
  return `"${name.replaceAll('"', '""')}"`;
}

export async function restoreDatabaseFromSheets() {
  const db = await getDb();
  if (!db) {
    throw new Error("Neon is unavailable, so the Google Sheets backup cannot be restored.");
  }

  clearSheetCache();

  for (const tableName of Object.keys(RESTORE_TABLES) as SheetTableName[]) {
    const table = RESTORE_TABLES[tableName];
    const rows = (await readSheetTable(tableName))
      .map((row) => ({ ...row, id: Number(row.id) }))
      .filter((row) => Number.isFinite(row.id));

    await db.delete(table);
    for (const row of rows) {
      await db.insert(table).values(row as never);
    }

    await db.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('public.${quoteIdent(tableName)}', 'id'), COALESCE((SELECT MAX(id) FROM ${quoteIdent(tableName)}), 1), (SELECT MAX(id) FROM ${quoteIdent(tableName)}) IS NOT NULL)`,
      ),
    );
  }

  console.log("[Sheets] Restored Neon from the Google Sheets backup.");
}

export function startSheetsBackupLoop() {
  if (!googleSheetsCredentialsConfigured()) return;

  const run = () => {
    void backupDatabaseToSheets().catch((error) => {
      console.warn("[Sheets] Backup failed:", error);
    });
  };

  run();
  setInterval(run, 15 * 60 * 1000).unref();
}
