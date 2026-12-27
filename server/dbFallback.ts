import { sheetsFallbackEnabled } from "./sheetsStore";

const READ_TIMEOUT_MS = 5_000;

export async function withReadFallback<T>(
  label: string,
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
  empty: T,
): Promise<T> {
  try {
    if (!sheetsFallbackEnabled()) {
      return await primary();
    }

    return await Promise.race([
      primary(),
      new Promise<T>((_, reject) => {
        setTimeout(() => reject(new Error(`${label} timed out`)), READ_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    if (!sheetsFallbackEnabled()) {
      console.warn(`[Database] ${label} failed:`, error);
      return empty;
    }

    console.warn(`[Database] ${label} failed, reading Google Sheets backup:`, error);
    try {
      return await fallback();
    } catch (fallbackError) {
      console.warn(`[Sheets] ${label} fallback failed:`, fallbackError);
      return empty;
    }
  }
}

export async function withWriteFallback<T>(
  label: string,
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
  afterPrimary?: () => Promise<void>,
): Promise<T> {
  try {
    const result = await primary();
    if (afterPrimary) {
      void afterPrimary().catch((error) => {
        console.warn(`[Sheets] Could not refresh backup after ${label}:`, error);
      });
    }
    return result;
  } catch (error) {
    if (!sheetsFallbackEnabled()) throw error;
    console.warn(`[Database] ${label} failed, writing Google Sheets backup:`, error);
    return fallback();
  }
}
