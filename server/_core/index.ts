import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net, { setDefaultAutoSelectFamily } from "net";
import { setDefaultResultOrder } from "dns";
import path from "path";
import { fileURLToPath } from "url";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerProjectUploads } from "./projectUploads";
import { registerResumeRoutes } from "./resumeRoutes";
import { registerSecurityHeaders } from "./security";
import { registerSeoRoutes } from "./seo";
import { registerStorageProxy } from "./storageProxy";
import { registerPublicMediaRoutes, warmPublicMediaCache } from "../publicMedia";
import { initializeKnowledgeBase } from "../rag";
import { appRouter } from "../routers";
import { ensureDbReady, pingDatabase } from "../db";
import { sheetsFallbackEnabled } from "../sheetsStore";
import { startSheetsBackupLoop } from "../sheetsBackup";
import { createContext } from "./context";

setDefaultResultOrder("ipv4first");
setDefaultAutoSelectFamily(false);

export function createApiApp() {
  const app = express();
  const trpcMiddleware = createExpressMiddleware({
    router: appRouter,
    createContext,
  });

  registerSecurityHeaders(app);
  registerSeoRoutes(app);
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerPublicMediaRoutes(app);
  registerOAuthRoutes(app);
  registerProjectUploads(app);
  registerResumeRoutes(app);
  app.get(["/api/health", "/health"], async (_req, res) => {
    const database = await pingDatabase();
    res.json({
      ok: true,
      service: "lidet-portfolio-api",
      database: database ? "up" : "down",
      sheetsFallback: sheetsFallbackEnabled(),
    });
  });
  app.use("/api/trpc", trpcMiddleware);
  app.use("/trpc", trpcMiddleware);

  return app;
}

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = createApiApp();
  const server = createServer(app);

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else if (process.env.SERVE_STATIC_FRONTEND !== "false") {
    const { serveStatic } = await import("./vite");
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    if (process.env.DATABASE_URL) {
      void ensureDbReady()
        .then(() => Promise.all([warmPublicMediaCache(), initializeKnowledgeBase()]))
        .catch((error) => {
          console.warn("[Database] Warmup failed:", error);
        });
    } else {
      void Promise.all([warmPublicMediaCache(), initializeKnowledgeBase()]).catch((error) => {
        console.warn("[Media] Warmup failed:", error);
      });
    }
    startSheetsBackupLoop();
  });
}

const isMainModule = process.argv[1]
  ? fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
  : false;

if (isMainModule) {
  startServer().catch(console.error);
}
