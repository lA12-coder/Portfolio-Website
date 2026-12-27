import "dotenv/config";
import { backupDatabaseToSheets } from "../server/sheetsBackup";

async function main() {
  const result = await backupDatabaseToSheets();
  if (!result.ok) {
    console.error(
      "Google Sheets backup needs GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SHEETS_CLIENT_EMAIL and GOOGLE_SHEETS_PRIVATE_KEY.",
    );
    process.exit(1);
  }

  console.log(`Google Sheets backup saved to spreadsheet ${result.spreadsheetId}.`);
  console.log(result.counts);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
