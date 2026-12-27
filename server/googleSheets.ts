import { importPKCS8, SignJWT } from "jose";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_URL = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE_URL = "https://www.googleapis.com/drive/v3/files";
const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.file",
].join(" ");

type ServiceAccount = {
  clientEmail: string;
  privateKey: string;
};

type TokenCache = {
  accessToken: string;
  expiresAt: number;
};

let tokenCache: TokenCache | null = null;

function normalizePrivateKey(value: string) {
  return value.replace(/\\n/g, "\n").trim();
}

function readServiceAccount(): ServiceAccount | null {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as { client_email?: string; private_key?: string };
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email,
          privateKey: normalizePrivateKey(parsed.private_key),
        };
      }
    } catch {
      console.warn("[Sheets] GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.");
    }
  }

  const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL?.trim() || process.env.GOOGLE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY || process.env.GOOGLE_PRIVATE_KEY;
  if (!clientEmail || !privateKey) return null;

  return {
    clientEmail,
    privateKey: normalizePrivateKey(privateKey),
  };
}

export function googleSheetsConfigured() {
  return Boolean(readServiceAccount() && process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim());
}

export function googleSheetsCredentialsConfigured() {
  return Boolean(readServiceAccount());
}

export function getSpreadsheetId() {
  return process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || "";
}

async function getAccessToken() {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.accessToken;
  }

  const account = readServiceAccount();
  if (!account) {
    throw new Error("Google Sheets credentials are not configured.");
  }

  const key = await importPKCS8(account.privateKey, "RS256");
  const assertion = await new SignJWT({ scope: SCOPES })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(account.clientEmail)
    .setAudience(TOKEN_URL)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(key);

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) {
    throw new Error(`Google Sheets auth failed with status ${response.status}.`);
  }

  const payload = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!payload.access_token) {
    throw new Error("Google Sheets auth did not return an access token.");
  }

  tokenCache = {
    accessToken: payload.access_token,
    expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000,
  };
  return tokenCache.accessToken;
}

async function sheetsFetch(path: string, init: RequestInit = {}) {
  const token = await getAccessToken();
  const response = await fetch(`${SHEETS_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Sheets request failed (${response.status}): ${detail.slice(0, 240)}`);
  }

  if (response.status === 204) return null;
  return response.json();
}

export async function createBackupSpreadsheet(title: string) {
  const created = (await sheetsFetch("", {
    method: "POST",
    body: JSON.stringify({
      properties: { title },
    }),
  })) as { spreadsheetId?: string; spreadsheetUrl?: string };

  if (!created.spreadsheetId) {
    throw new Error("Google Sheets did not return a spreadsheet ID.");
  }

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}`,
  };
}

export async function shareSpreadsheet(spreadsheetId: string, email: string) {
  const token = await getAccessToken();
  const response = await fetch(`${DRIVE_URL}/${spreadsheetId}/permissions?sendNotificationEmail=false`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "user",
      role: "writer",
      emailAddress: email,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Could not share the backup spreadsheet (${response.status}): ${detail.slice(0, 240)}`);
  }
}

export async function getSpreadsheetSheets(spreadsheetId: string) {
  const payload = (await sheetsFetch(`/${spreadsheetId}?fields=sheets.properties`)) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  return (payload.sheets ?? [])
    .map((sheet) => sheet.properties)
    .filter((properties): properties is { sheetId: number; title: string } =>
      typeof properties?.sheetId === "number" && Boolean(properties.title),
    );
}

export async function ensureSheetTabs(spreadsheetId: string, titles: string[]) {
  const existing = await getSpreadsheetSheets(spreadsheetId);
  const existingTitles = new Set(existing.map((sheet) => sheet.title));
  const missing = titles.filter((title) => !existingTitles.has(title));
  if (missing.length === 0) return;

  await sheetsFetch(`/${spreadsheetId}:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      requests: missing.map((title) => ({
        addSheet: { properties: { title } },
      })),
    }),
  });
}

export async function readSheetValues(spreadsheetId: string, title: string) {
  const range = encodeURIComponent(`'${title}'`);
  const payload = (await sheetsFetch(`/${spreadsheetId}/values/${range}`)) as {
    values?: string[][];
  };
  return payload.values ?? [];
}

export async function replaceSheetValues(spreadsheetId: string, title: string, values: string[][]) {
  const range = encodeURIComponent(`'${title}'`);
  await sheetsFetch(`/${spreadsheetId}/values/${range}:clear`, {
    method: "POST",
    body: JSON.stringify({}),
  });

  if (values.length === 0) return;

  await sheetsFetch(`/${spreadsheetId}/values/${range}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values }),
  });
}
