import {
  ensureSheetTabs,
  getSpreadsheetId,
  googleSheetsConfigured,
  readSheetValues,
  replaceSheetValues,
} from "./googleSheets";

export const SHEET_CELL_LIMIT = 45_000;
const CHUNK_SHEET = "_chunks";

export type SheetTableName =
  | "users"
  | "projects"
  | "skills"
  | "experiences"
  | "certificates"
  | "blogPosts"
  | "newsletterSubscribers"
  | "testimonials"
  | "contactSubmissions"
  | "ragKnowledgeBase"
  | "resumeAssets"
  | "chatLogs"
  | "resumeAnalyzerLogs";

export const SHEET_TABLES: Record<SheetTableName, string[]> = {
  users: ["id", "openId", "name", "email", "loginMethod", "role", "createdAt", "updatedAt", "lastSignedIn"],
  projects: ["id", "title", "description", "category", "technologies", "imageUrl", "projectUrl", "githubUrl", "order", "createdAt", "updatedAt"],
  skills: ["id", "name", "percentage", "category", "order", "createdAt", "updatedAt"],
  experiences: ["id", "title", "organization", "location", "startDate", "endDate", "description", "technologies", "order", "createdAt", "updatedAt"],
  certificates: ["id", "title", "issuer", "issuedDate", "description", "tags", "imageUrl", "certificateUrl", "order", "createdAt", "updatedAt"],
  blogPosts: ["id", "title", "slug", "excerpt", "content", "coverImageUrl", "tags", "isPublished", "publishedAt", "order", "createdAt", "updatedAt"],
  newsletterSubscribers: ["id", "email", "isActive", "createdAt", "updatedAt"],
  testimonials: ["id", "authorName", "authorTitle", "authorCompany", "content", "rating", "isApproved", "createdAt", "updatedAt"],
  contactSubmissions: ["id", "name", "email", "message", "isRead", "createdAt"],
  ragKnowledgeBase: ["id", "chunkId", "content", "embedding", "metadata", "createdAt", "updatedAt"],
  resumeAssets: ["id", "fileName", "dataUrl", "byteSize", "createdAt"],
  chatLogs: ["id", "visitorId", "question", "answer", "createdAt"],
  resumeAnalyzerLogs: ["id", "visitorId", "jobDescription", "matchScore", "analysis", "createdAt"],
};

const DATE_FIELDS = new Set(["createdAt", "updatedAt", "lastSignedIn", "publishedAt"]);
const NUMBER_FIELDS = new Set([
  "id",
  "percentage",
  "order",
  "isPublished",
  "isActive",
  "rating",
  "isApproved",
  "isRead",
  "byteSize",
  "matchScore",
]);

type SheetRow = Record<string, unknown>;

const tableCache = new Map<SheetTableName, { expiresAt: number; rows: SheetRow[] }>();
const CACHE_MS = 30_000;

export function sheetsFallbackEnabled() {
  return googleSheetsConfigured();
}

function cellValue(value: unknown) {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export function chunkText(value: string, limit = SHEET_CELL_LIMIT) {
  if (value.length <= limit) return [value];
  const chunks: string[] = [];
  for (let index = 0; index < value.length; index += limit) {
    chunks.push(value.slice(index, index + limit));
  }
  return chunks;
}

export function serializeTable(table: SheetTableName, rows: SheetRow[]) {
  const columns = SHEET_TABLES[table];
  const values: string[][] = [columns];
  const chunks: string[][] = [["table", "rowId", "field", "part", "value"]];

  for (const row of rows) {
    const rowId = cellValue(row.id);
    values.push(
      columns.map((column) => {
        const raw = cellValue(row[column]);
        if (raw.length <= SHEET_CELL_LIMIT) return raw;
        const parts = chunkText(raw);
        parts.forEach((part, index) => {
          chunks.push([table, rowId, column, String(index), part]);
        });
        return `__chunked__:${parts.length}`;
      }),
    );
  }

  return { values, chunks: chunks.length > 1 ? chunks : [chunks[0]] };
}

function parseCell(column: string, value: string) {
  if (value === "") return null;
  if (DATE_FIELDS.has(column)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date;
  }
  if (NUMBER_FIELDS.has(column)) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }
  return value;
}

export function deserializeTable(table: SheetTableName, values: string[][], chunkRows: string[][] = []) {
  if (values.length === 0) return [];
  const headers = values[0];
  const chunkMap = new Map<string, string[]>();

  for (const chunk of chunkRows.slice(1)) {
    const [chunkTable, rowId, field, part, text] = chunk;
    if (chunkTable !== table) continue;
    const key = `${rowId}:${field}`;
    const parts = chunkMap.get(key) ?? [];
    parts[Number(part)] = text ?? "";
    chunkMap.set(key, parts);
  }

  return values.slice(1).map((row) => {
    const record: SheetRow = {};
    headers.forEach((header, index) => {
      const raw = row[index] ?? "";
      if (raw.startsWith("__chunked__:")) {
        const parts = chunkMap.get(`${row[0]}:${header}`) ?? [];
        record[header] = parseCell(header, parts.join(""));
        return;
      }
      record[header] = parseCell(header, raw);
    });
    return record;
  });
}

async function readChunkRows(spreadsheetId: string) {
  try {
    return await readSheetValues(spreadsheetId, CHUNK_SHEET);
  } catch {
    return [];
  }
}

export async function readSheetTable(table: SheetTableName) {
  if (!googleSheetsConfigured()) return [];

  const cached = tableCache.get(table);
  if (cached && cached.expiresAt > Date.now()) return cached.rows;

  const spreadsheetId = getSpreadsheetId();
  await ensureSheetTabs(spreadsheetId, [...Object.keys(SHEET_TABLES), CHUNK_SHEET]);
  const [values, chunks] = await Promise.all([
    readSheetValues(spreadsheetId, table),
    readChunkRows(spreadsheetId),
  ]);
  const rows = deserializeTable(table, values, chunks);
  tableCache.set(table, { rows, expiresAt: Date.now() + CACHE_MS });
  return rows;
}

export async function writeSheetTable(table: SheetTableName, rows: SheetRow[]) {
  if (!googleSheetsConfigured()) {
    throw new Error("Google Sheets backup is not configured.");
  }

  const spreadsheetId = getSpreadsheetId();
  await ensureSheetTabs(spreadsheetId, [...Object.keys(SHEET_TABLES), CHUNK_SHEET]);
  const serialized = serializeTable(table, rows);
  await replaceSheetValues(spreadsheetId, table, serialized.values);

  const existingChunks = await readChunkRows(spreadsheetId);
  const kept = existingChunks.filter((row, index) => index === 0 || row[0] !== table);
  const nextChunks = [
    ["table", "rowId", "field", "part", "value"],
    ...kept.slice(1),
    ...serialized.chunks.slice(1),
  ];
  await replaceSheetValues(spreadsheetId, CHUNK_SHEET, nextChunks);
  tableCache.delete(table);
}

export async function writeSheetSnapshot(snapshot: Partial<Record<SheetTableName, SheetRow[]>>) {
  for (const table of Object.keys(SHEET_TABLES) as SheetTableName[]) {
    await writeSheetTable(table, snapshot[table] ?? []);
  }
}

export function nextSheetId(rows: SheetRow[]) {
  return rows.reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1;
}

export async function readSheetMeta() {
  if (!googleSheetsConfigured()) return {} as Record<string, string>;
  const spreadsheetId = getSpreadsheetId();
  await ensureSheetTabs(spreadsheetId, ["_meta"]);
  const values = await readSheetValues(spreadsheetId, "_meta");
  const meta: Record<string, string> = {};
  for (const row of values.slice(1)) {
    if (row[0]) meta[row[0]] = row[1] ?? "";
  }
  return meta;
}

export async function writeSheetMeta(meta: Record<string, string>) {
  if (!googleSheetsConfigured()) {
    throw new Error("Google Sheets backup is not configured.");
  }
  const spreadsheetId = getSpreadsheetId();
  await ensureSheetTabs(spreadsheetId, ["_meta"]);
  await replaceSheetValues(spreadsheetId, "_meta", [
    ["key", "value"],
    ...Object.entries(meta),
  ]);
}

export function clearSheetCache() {
  tableCache.clear();
}
