import type { Express, Request, Response } from "express";

export function registerFirebaseFileRoutes(app: Express) {
  app.get("/api/files/*", async (_req: Request, res: Response) => {
    res.status(404).json({ error: "File not found." });
  });
}
