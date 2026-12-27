import type { Express, Request, Response } from "express";

import { getLatestResumeAssetFile } from "../db";

function sendPdfBuffer(res: Response, buffer: Buffer, fileName: string, disposition: "inline" | "attachment") {
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Length", String(buffer.length));
  res.setHeader("Content-Disposition", `${disposition}; filename="${fileName.replace(/"/g, "")}"`);
  res.setHeader("Cache-Control", "public, max-age=300");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.end(buffer);
}

export function registerResumeRoutes(app: Express) {
  app.get("/api/resume/pdf", async (req: Request, res: Response) => {
    try {
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      const asset = await getLatestResumeAssetFile();

      if (!asset) {
        res.status(404).json({ error: "Resume PDF not found." });
        return;
      }

      const [, base64] = asset.dataUrl.split(",");
      sendPdfBuffer(res, Buffer.from(base64, "base64"), asset.fileName, disposition);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Resume PDF failed to load.";
      res.status(500).json({ error: message });
    }
  });
}
