import type { Express, Request, Response } from "express";
import {
  getCertificateImage,
  getCertificateImages,
  getProjectImage,
  getProjectImages,
} from "./db";

const DATA_URL = /^data:(image\/(?:avif|gif|jpeg|png|svg\+xml|webp));base64,([a-z0-9+/=\s]+)$/i;

type MediaKind = "projects" | "certificates";

type CachedMedia =
  | { kind: "bytes"; mimeType: string; buffer: Buffer; etag: string }
  | { kind: "redirect"; location: string; etag: string };

const mediaCache = new Map<string, CachedMedia>();
const inflight = new Map<string, Promise<CachedMedia | null>>();
let warmPromise: Promise<void> | null = null;

function versionStamp(value: Date | string | null | undefined) {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function cacheKey(kind: MediaKind, id: number) {
  return `${kind}:${id}`;
}

export function toPublicImageUrl(
  kind: MediaKind,
  id: number,
  imageUrl: string | null | undefined,
  updatedAt?: Date | string | null,
) {
  if (!imageUrl) return imageUrl ?? null;
  if (!imageUrl.startsWith("data:image/")) return imageUrl;
  return `/api/media/${kind}/${id}?v=${versionStamp(updatedAt)}`;
}

function decodeDataUrl(dataUrl: string, updatedAt?: Date | string | null): CachedMedia | null {
  const match = DATA_URL.exec(dataUrl);
  if (!match) return null;

  const [, mimeType, base64] = match;
  return {
    kind: "bytes",
    mimeType: mimeType.toLowerCase(),
    buffer: Buffer.from(base64.replace(/\s/g, ""), "base64"),
    etag: `"${versionStamp(updatedAt)}-${base64.length}"`,
  };
}

function remember(kind: MediaKind, id: number, imageUrl: string | null | undefined, updatedAt?: Date | string | null) {
  const key = cacheKey(kind, id);
  if (!imageUrl) {
    mediaCache.delete(key);
    return null;
  }

  if (imageUrl.startsWith("data:image/")) {
    const decoded = decodeDataUrl(imageUrl, updatedAt);
    if (decoded) mediaCache.set(key, decoded);
    return decoded;
  }

  const redirected: CachedMedia = {
    kind: "redirect",
    location: imageUrl,
    etag: `"${versionStamp(updatedAt)}"`,
  };
  mediaCache.set(key, redirected);
  return redirected;
}

async function loadMedia(kind: MediaKind, id: number) {
  const key = cacheKey(kind, id);
  const cached = mediaCache.get(key);
  if (cached) return cached;

  const pending = inflight.get(key);
  if (pending) return pending;

  const request = (async () => {
    const row = kind === "projects" ? await getProjectImage(id) : await getCertificateImage(id);
    return remember(kind, id, row?.imageUrl, row?.updatedAt);
  })().finally(() => {
    inflight.delete(key);
  });

  inflight.set(key, request);
  return request;
}

function sendCached(req: Request, res: Response, media: CachedMedia) {
  res.setHeader("ETag", media.etag);
  res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");

  if (req.headers["if-none-match"] === media.etag) {
    res.status(304).end();
    return;
  }

  if (media.kind === "redirect") {
    res.redirect(302, media.location);
    return;
  }

  res.setHeader("Content-Type", media.mimeType);
  res.setHeader("Content-Length", String(media.buffer.length));
  res.end(media.buffer);
}

export function invalidatePublicMedia(kind?: MediaKind, id?: number) {
  warmPromise = null;

  if (!kind) {
    mediaCache.clear();
    return;
  }

  if (id) {
    mediaCache.delete(cacheKey(kind, id));
    return;
  }

  for (const key of Array.from(mediaCache.keys())) {
    if (key.startsWith(`${kind}:`)) mediaCache.delete(key);
  }
}

export function warmPublicMediaCache() {
  if (!warmPromise) {
    warmPromise = (async () => {
      const [projectRows, certificateRows] = await Promise.all([getProjectImages(), getCertificateImages()]);
      for (const row of projectRows) remember("projects", row.id, row.imageUrl, row.updatedAt);
      for (const row of certificateRows) remember("certificates", row.id, row.imageUrl, row.updatedAt);
    })().catch((error) => {
      warmPromise = null;
      throw error;
    });
  }

  return warmPromise;
}

export function registerPublicMediaRoutes(app: Express) {
  app.get("/api/media/:kind/:id", async (req: Request, res: Response) => {
    const kind = req.params.kind;
    const id = Number(req.params.id);

    if ((kind !== "projects" && kind !== "certificates") || !Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: "Unknown media request." });
      return;
    }

    try {
      const media = await loadMedia(kind, id);
      if (!media) {
        res.status(404).json({ error: "Image not found." });
        return;
      }

      sendCached(req, res, media);
    } catch (error) {
      console.warn("[Media] Could not serve image:", error);
      res.status(500).json({ error: "Image could not be loaded." });
    }
  });
}
