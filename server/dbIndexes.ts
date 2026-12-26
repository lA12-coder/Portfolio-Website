import "dotenv/config";
import { ensureDbReady } from "./db";

async function main() {
  await ensureDbReady();
  console.log("[Database] Connected to Neon Postgres.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
