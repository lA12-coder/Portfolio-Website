import { afterEach, describe, expect, it } from "vitest";
import { chunkText, deserializeTable, serializeTable, SHEET_CELL_LIMIT } from "./sheetsStore";
import { withReadFallback, withWriteFallback } from "./dbFallback";

describe("Google Sheets backup helpers", () => {
  const originalEnv = {
    email: process.env.GOOGLE_SHEETS_CLIENT_EMAIL,
    key: process.env.GOOGLE_SHEETS_PRIVATE_KEY,
    sheetId: process.env.GOOGLE_SHEETS_SPREADSHEET_ID,
  };

  afterEach(() => {
    if (originalEnv.email === undefined) delete process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
    else process.env.GOOGLE_SHEETS_CLIENT_EMAIL = originalEnv.email;
    if (originalEnv.key === undefined) delete process.env.GOOGLE_SHEETS_PRIVATE_KEY;
    else process.env.GOOGLE_SHEETS_PRIVATE_KEY = originalEnv.key;
    if (originalEnv.sheetId === undefined) delete process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
    else process.env.GOOGLE_SHEETS_SPREADSHEET_ID = originalEnv.sheetId;
  });

  it("splits oversized cell values into sheet-safe chunks", () => {
    const value = "a".repeat(SHEET_CELL_LIMIT + 12);
    const chunks = chunkText(value);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(SHEET_CELL_LIMIT);
    expect(chunks.join("")).toBe(value);
  });

  it("round-trips chunked resume and knowledge-base fields", () => {
    const dataUrl = `data:application/pdf;base64,${"A".repeat(SHEET_CELL_LIMIT + 25)}`;
    const serialized = serializeTable("resumeAssets", [
      {
        id: 1,
        fileName: "resume.pdf",
        dataUrl,
        byteSize: 120,
        createdAt: new Date("2026-06-07T12:00:00.000Z"),
      },
    ]);
    const restored = deserializeTable("resumeAssets", serialized.values, serialized.chunks);

    expect(serialized.values[1][2]).toMatch(/^__chunked__:/);
    expect(restored[0]?.dataUrl).toBe(dataUrl);
    expect(restored[0]?.fileName).toBe("resume.pdf");
    expect(restored[0]?.byteSize).toBe(120);
  });

  it("reads from the Sheets fallback when the primary store fails", async () => {
    process.env.GOOGLE_SHEETS_CLIENT_EMAIL = "backup@example.iam.gserviceaccount.com";
    process.env.GOOGLE_SHEETS_PRIVATE_KEY = "test-key";
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID = "sheet-id";

    const result = await withReadFallback(
      "getProjects",
      async () => {
        throw new Error("Neon is down");
      },
      async () => [{ id: 1, title: "Backup project" }],
      [],
    );

    expect(result).toEqual([{ id: 1, title: "Backup project" }]);
  });

  it("writes to the Sheets fallback when the primary store fails", async () => {
    process.env.GOOGLE_SHEETS_CLIENT_EMAIL = "backup@example.iam.gserviceaccount.com";
    process.env.GOOGLE_SHEETS_PRIVATE_KEY = "test-key";
    process.env.GOOGLE_SHEETS_SPREADSHEET_ID = "sheet-id";

    const result = await withWriteFallback(
      "createProject",
      async () => {
        throw new Error("Neon is down");
      },
      async () => "saved-to-sheets",
    );

    expect(result).toBe("saved-to-sheets");
  });
});
