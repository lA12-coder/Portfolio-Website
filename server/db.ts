import { lookup } from "node:dns/promises";
import net from "node:net";

net.setDefaultAutoSelectFamily(false);
import { eq, desc, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import {
  InsertUser,
  users,
  projects,
  skills,
  experiences,
  certificates,
  blogPosts,
  newsletterSubscribers,
  testimonials,
  contactSubmissions,
  ragKnowledgeBase,
  resumeAssets,
  chatLogs,
  resumeAnalyzerLogs,
  InsertProject,
  InsertSkill,
  InsertExperience,
  InsertCertificate,
  InsertBlogPost,
  InsertNewsletterSubscriber,
  InsertTestimonial,
  InsertContactSubmission,
  InsertRagKnowledgeBase,
  InsertResumeAsset,
  InsertChatLog,
  InsertResumeAnalyzerLog,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import { withReadFallback, withWriteFallback } from "./dbFallback";
import {
  nextSheetId,
  readSheetTable,
  sheetsFallbackEnabled,
  writeSheetTable,
} from "./sheetsStore";

let _db: ReturnType<typeof drizzle> | null = null;
let _client: ReturnType<typeof postgres> | null = null;

function connectTcp(
  host: string,
  port: number,
  timeoutMs: number,
  onSocket?: (socket: net.Socket) => void,
) {
  return new Promise<net.Socket>((resolve, reject) => {
    const socket = net.connect({ host, port, family: 4 });
    onSocket?.(socket);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`Database connect timed out for ${host}`));
    }, timeoutMs);

    socket.once("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

async function connectFirstReachable(addresses: string[], port: number, timeoutMs: number) {
  if (addresses.length === 0) {
    throw new Error("No IPv4 addresses resolved for the database.");
  }

  const errors: Error[] = [];
  const pending = new Set<net.Socket>();

  return await new Promise<net.Socket>((resolve, reject) => {
    let settled = false;
    let remaining = addresses.length;

    const failOne = (error: unknown) => {
      errors.push(error instanceof Error ? error : new Error(String(error)));
      remaining -= 1;
      if (!settled && remaining === 0) {
        settled = true;
        reject(new AggregateError(errors, "Could not reach the database."));
      }
    };

    for (const address of addresses) {
      void connectTcp(address, port, timeoutMs, (socket) => pending.add(socket))
        .then((socket) => {
          pending.delete(socket);
          if (settled) {
            socket.destroy();
            return;
          }
          settled = true;
          for (const other of Array.from(pending)) other.destroy();
          pending.clear();
          resolve(socket);
        })
        .catch(failOne);
    }
  });
}

async function createDatabaseSocket() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to connect to Neon.");
  }

  const url = new URL(connectionString);
  const port = Number(url.port || 5432);
  const records = await lookup(url.hostname, { all: true, family: 4 });
  const socket = await connectFirstReachable(
    records.map((record) => record.address),
    port,
    2000,
  );

  // Keep the original hostname so TLS SNI still matches Neon after an IP connect.
  Object.assign(socket, { host: url.hostname, port });
  return socket;
}

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _client = postgres(process.env.DATABASE_URL, {
        prepare: false,
        connect_timeout: 8,
        // postgres.js accepts a preconnected socket; the published types omit it.
        socket: createDatabaseSocket,
      } as Parameters<typeof postgres>[1]);
      _db = drizzle(_client);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function ensureDbReady() {
  const db = await getDb();
  if (!db || !_client) {
    throw new Error("DATABASE_URL is required to connect to Neon.");
  }
  await _client`select 1`;
  return db;
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

function scheduleSheetsBackup() {
  if (!sheetsFallbackEnabled()) return Promise.resolve();
  return import("./sheetsBackup").then((module) => module.backupDatabaseToSheets()).then(() => undefined);
}

function asRows<T>(rows: Record<string, unknown>[]) {
  return rows as T[];
}

function byOrder<T extends { order?: number | null }>(rows: T[]) {
  return [...rows].sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
}

function storedImageMarker(imageUrl: string | null | undefined) {
  if (!imageUrl) return imageUrl ?? null;
  return imageUrl.startsWith("data:image/") ? "data:image/stored" : imageUrl;
}

const publicProjectImage = sql<string | null>`case when ${projects.imageUrl} like 'data:image/%' then 'data:image/stored' else ${projects.imageUrl} end`;
const publicCertificateImage = sql<string | null>`case when ${certificates.imageUrl} like 'data:image/%' then 'data:image/stored' else ${certificates.imageUrl} end`;

function byCreatedAtDesc<T extends { createdAt?: Date | string | null }>(rows: T[]) {
  return [...rows].sort(
    (left, right) => new Date(right.createdAt ?? 0).getTime() - new Date(left.createdAt ?? 0).getTime(),
  );
}

async function markSheetsDirty() {
  const module = await import("./sheetsBackup");
  module.markSheetsDirty();
}

async function writeWithFallback<T>(
  label: string,
  primary: () => Promise<T>,
  fallback: () => Promise<T>,
) {
  return withWriteFallback(
    label,
    primary,
    async () => {
      const result = await fallback();
      await markSheetsDirty();
      return result;
    },
    scheduleSheetsBackup,
  );
}

async function insertSheetRow(table: Parameters<typeof readSheetTable>[0], data: Record<string, unknown>) {
  const rows = await readSheetTable(table);
  const now = new Date();
  const row = {
    ...data,
    id: data.id ?? nextSheetId(rows),
    createdAt: data.createdAt ?? now,
    updatedAt: data.updatedAt ?? now,
  };
  await writeSheetTable(table, [...rows, row]);
  return row;
}

async function updateSheetRow(
  table: Parameters<typeof readSheetTable>[0],
  match: (row: Record<string, unknown>) => boolean,
  patch: Record<string, unknown>,
) {
  const rows = await readSheetTable(table);
  await writeSheetTable(
    table,
    rows.map((row) => (match(row) ? { ...row, ...patch, updatedAt: patch.updatedAt ?? new Date() } : row)),
  );
}

async function deleteSheetRows(
  table: Parameters<typeof readSheetTable>[0],
  match: (row: Record<string, unknown>) => boolean,
) {
  const rows = await readSheetTable(table);
  await writeSheetTable(table, rows.filter((row) => !match(row)));
}

export async function pingDatabase() {
  try {
    await Promise.race([
      ensureDbReady(),
      new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Database ping timed out")), 3_000);
      }),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  try {
    await writeWithFallback(
      "upsertUser",
      async () => {
        const db = await requireDb();
        const values: InsertUser = {
          openId: user.openId,
        };
        const updateSet: Record<string, unknown> = {};

        const textFields = ["name", "email", "loginMethod"] as const;
        type TextField = (typeof textFields)[number];

        const assignNullable = (field: TextField) => {
          const value = user[field];
          if (value === undefined) return;
          const normalized = value ?? null;
          values[field] = normalized;
          updateSet[field] = normalized;
        };

        textFields.forEach(assignNullable);

        if (user.lastSignedIn !== undefined) {
          values.lastSignedIn = user.lastSignedIn;
          updateSet.lastSignedIn = user.lastSignedIn;
        }
        if (user.role !== undefined) {
          values.role = user.role;
          updateSet.role = user.role;
        } else if (
          user.openId === ENV.ownerGoogleSub ||
          (user.email && user.email === ENV.ownerEmail)
        ) {
          values.role = "admin";
          updateSet.role = "admin";
        }

        if (!values.lastSignedIn) {
          values.lastSignedIn = new Date();
        }

        if (Object.keys(updateSet).length === 0) {
          updateSet.lastSignedIn = new Date();
        }

        await db.insert(users).values(values).onConflictDoUpdate({
          target: users.openId,
          set: updateSet,
        });
      },
      async () => {
        const rows = await readSheetTable("users");
        const existing = rows.find((row) => row.openId === user.openId);
        const now = new Date();
        const role =
          user.role ??
          (user.openId === ENV.ownerGoogleSub || (user.email && user.email === ENV.ownerEmail)
            ? "admin"
            : "user");

        if (existing) {
          await writeSheetTable(
            "users",
            rows.map((row) =>
              row.openId === user.openId
                ? {
                    ...row,
                    name: user.name ?? row.name,
                    email: user.email ?? row.email,
                    loginMethod: user.loginMethod ?? row.loginMethod,
                    role: user.role ?? row.role ?? role,
                    lastSignedIn: user.lastSignedIn ?? now,
                    updatedAt: now,
                  }
                : row,
            ),
          );
          return;
        }

        await insertSheetRow("users", {
          openId: user.openId,
          name: user.name ?? null,
          email: user.email ?? null,
          loginMethod: user.loginMethod ?? null,
          role,
          lastSignedIn: user.lastSignedIn ?? now,
        });
      },
    );
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  return withReadFallback(
    "getUserByOpenId",
    async () => {
      const db = await requireDb();
      const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
      return result.length > 0 ? result[0] : undefined;
    },
    async () => {
      const rows = asRows<typeof users.$inferSelect>(await readSheetTable("users"));
      return rows.find((row) => row.openId === openId);
    },
    undefined,
  );
}

export async function getProjects() {
  return withReadFallback(
    "getProjects",
    async () => (await requireDb()).select().from(projects).orderBy(projects.order),
    async () => byOrder(asRows<typeof projects.$inferSelect>(await readSheetTable("projects"))),
    [],
  );
}

export async function getPublicProjects() {
  return withReadFallback(
    "getPublicProjects",
    async () =>
      (await requireDb())
        .select({
          id: projects.id,
          title: projects.title,
          description: projects.description,
          category: projects.category,
          technologies: projects.technologies,
          imageUrl: publicProjectImage,
          projectUrl: projects.projectUrl,
          githubUrl: projects.githubUrl,
          order: projects.order,
          createdAt: projects.createdAt,
          updatedAt: projects.updatedAt,
        })
        .from(projects)
        .orderBy(projects.order),
    async () =>
      byOrder(asRows<typeof projects.$inferSelect>(await readSheetTable("projects"))).map((row) => ({
        ...row,
        imageUrl: storedImageMarker(row.imageUrl),
      })),
    [],
  );
}

export async function getProjectImages() {
  return withReadFallback(
    "getProjectImages",
    async () =>
      (await requireDb()).select({
        id: projects.id,
        imageUrl: projects.imageUrl,
        updatedAt: projects.updatedAt,
      }).from(projects),
    async () =>
      asRows<typeof projects.$inferSelect>(await readSheetTable("projects")).map((row) => ({
        id: row.id,
        imageUrl: row.imageUrl,
        updatedAt: row.updatedAt,
      })),
    [],
  );
}

export async function getProjectImage(id: number) {
  return withReadFallback(
    "getProjectImage",
    async () => {
      const result = await (await requireDb())
        .select({
          id: projects.id,
          imageUrl: projects.imageUrl,
          updatedAt: projects.updatedAt,
        })
        .from(projects)
        .where(eq(projects.id, id))
        .limit(1);
      return result[0];
    },
    async () => {
      const row = asRows<typeof projects.$inferSelect>(await readSheetTable("projects")).find((item) => item.id === id);
      return row ? { id: row.id, imageUrl: row.imageUrl, updatedAt: row.updatedAt } : undefined;
    },
    undefined,
  );
}

export async function getProjectGithubRefs() {
  return withReadFallback(
    "getProjectGithubRefs",
    async () => (await requireDb()).select({
      id: projects.id,
      githubUrl: projects.githubUrl,
    }).from(projects).orderBy(projects.order),
    async () => byOrder(asRows<typeof projects.$inferSelect>(await readSheetTable("projects"))).map((row) => ({
      id: row.id,
      githubUrl: row.githubUrl,
    })),
    [],
  );
}

export async function getProjectById(id: number) {
  return withReadFallback(
    "getProjectById",
    async () => {
      const result = await (await requireDb()).select().from(projects).where(eq(projects.id, id)).limit(1);
      return result[0];
    },
    async () =>
      asRows<typeof projects.$inferSelect>(await readSheetTable("projects")).find((row) => row.id === id),
    undefined,
  );
}

export async function createProject(data: InsertProject) {
  await writeWithFallback(
    "createProject",
    async () => {
      await (await requireDb()).insert(projects).values(data);
    },
    async () => {
      await insertSheetRow("projects", data as Record<string, unknown>);
    },
  );
}

export async function updateProject(id: number, data: Partial<InsertProject>) {
  await writeWithFallback(
    "updateProject",
    async () => {
      await (await requireDb()).update(projects).set(data).where(eq(projects.id, id));
    },
    async () => {
      await updateSheetRow("projects", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteProject(id: number) {
  await writeWithFallback(
    "deleteProject",
    async () => {
      await (await requireDb()).delete(projects).where(eq(projects.id, id));
    },
    async () => {
      await deleteSheetRows("projects", (row) => Number(row.id) === id);
    },
  );
}

export async function getSkills() {
  return withReadFallback(
    "getSkills",
    async () => (await requireDb()).select().from(skills).orderBy(skills.order),
    async () => byOrder(asRows<typeof skills.$inferSelect>(await readSheetTable("skills"))),
    [],
  );
}

export async function createSkill(data: InsertSkill) {
  await writeWithFallback(
    "createSkill",
    async () => {
      await (await requireDb()).insert(skills).values(data);
    },
    async () => {
      await insertSheetRow("skills", data as Record<string, unknown>);
    },
  );
}

export async function updateSkill(id: number, data: Partial<InsertSkill>) {
  await writeWithFallback(
    "updateSkill",
    async () => {
      await (await requireDb()).update(skills).set(data).where(eq(skills.id, id));
    },
    async () => {
      await updateSheetRow("skills", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteSkill(id: number) {
  await writeWithFallback(
    "deleteSkill",
    async () => {
      await (await requireDb()).delete(skills).where(eq(skills.id, id));
    },
    async () => {
      await deleteSheetRows("skills", (row) => Number(row.id) === id);
    },
  );
}

export async function getExperiences() {
  return withReadFallback(
    "getExperiences",
    async () => (await requireDb()).select().from(experiences).orderBy(experiences.order),
    async () => byOrder(asRows<typeof experiences.$inferSelect>(await readSheetTable("experiences"))),
    [],
  );
}

export async function createExperience(data: InsertExperience) {
  await writeWithFallback(
    "createExperience",
    async () => {
      await (await requireDb()).insert(experiences).values(data);
    },
    async () => {
      await insertSheetRow("experiences", data as Record<string, unknown>);
    },
  );
}

export async function updateExperience(id: number, data: Partial<InsertExperience>) {
  await writeWithFallback(
    "updateExperience",
    async () => {
      await (await requireDb()).update(experiences).set(data).where(eq(experiences.id, id));
    },
    async () => {
      await updateSheetRow("experiences", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteExperience(id: number) {
  await writeWithFallback(
    "deleteExperience",
    async () => {
      await (await requireDb()).delete(experiences).where(eq(experiences.id, id));
    },
    async () => {
      await deleteSheetRows("experiences", (row) => Number(row.id) === id);
    },
  );
}

function withCertificateTags<T extends { tags?: string | null }>(rows: T[]) {
  return rows.map((row) => ({
    ...row,
    tags: row.tags && row.tags.trim() ? row.tags : "[]",
  }));
}

export async function getCertificates() {
  return withReadFallback(
    "getCertificates",
    async () => withCertificateTags(await (await requireDb()).select().from(certificates).orderBy(certificates.order)),
    async () => withCertificateTags(byOrder(asRows<typeof certificates.$inferSelect>(await readSheetTable("certificates")))),
    [],
  );
}

export async function getPublicCertificates() {
  return withReadFallback(
    "getPublicCertificates",
    async () =>
      withCertificateTags(
        await (await requireDb())
          .select({
            id: certificates.id,
            title: certificates.title,
            issuer: certificates.issuer,
            issuedDate: certificates.issuedDate,
            description: certificates.description,
            tags: certificates.tags,
            imageUrl: publicCertificateImage,
            certificateUrl: certificates.certificateUrl,
            order: certificates.order,
            createdAt: certificates.createdAt,
            updatedAt: certificates.updatedAt,
          })
          .from(certificates)
          .orderBy(certificates.order),
      ),
    async () =>
      withCertificateTags(byOrder(asRows<typeof certificates.$inferSelect>(await readSheetTable("certificates")))).map((row) => ({
        ...row,
        imageUrl: storedImageMarker(row.imageUrl),
      })),
    [],
  );
}

export async function getCertificateImages() {
  return withReadFallback(
    "getCertificateImages",
    async () =>
      (await requireDb()).select({
        id: certificates.id,
        imageUrl: certificates.imageUrl,
        updatedAt: certificates.updatedAt,
      }).from(certificates),
    async () =>
      asRows<typeof certificates.$inferSelect>(await readSheetTable("certificates")).map((row) => ({
        id: row.id,
        imageUrl: row.imageUrl,
        updatedAt: row.updatedAt,
      })),
    [],
  );
}

export async function getCertificateImage(id: number) {
  return withReadFallback(
    "getCertificateImage",
    async () => {
      const result = await (await requireDb())
        .select({
          id: certificates.id,
          imageUrl: certificates.imageUrl,
          updatedAt: certificates.updatedAt,
        })
        .from(certificates)
        .where(eq(certificates.id, id))
        .limit(1);
      return result[0];
    },
    async () => {
      const row = asRows<typeof certificates.$inferSelect>(await readSheetTable("certificates")).find((item) => item.id === id);
      return row ? { id: row.id, imageUrl: row.imageUrl, updatedAt: row.updatedAt } : undefined;
    },
    undefined,
  );
}

export async function createCertificate(data: InsertCertificate) {
  await writeWithFallback(
    "createCertificate",
    async () => {
      await (await requireDb()).insert(certificates).values(data);
    },
    async () => {
      await insertSheetRow("certificates", data as Record<string, unknown>);
    },
  );
}

export async function updateCertificate(id: number, data: Partial<InsertCertificate>) {
  await writeWithFallback(
    "updateCertificate",
    async () => {
      await (await requireDb()).update(certificates).set(data).where(eq(certificates.id, id));
    },
    async () => {
      await updateSheetRow("certificates", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteCertificate(id: number) {
  await writeWithFallback(
    "deleteCertificate",
    async () => {
      await (await requireDb()).delete(certificates).where(eq(certificates.id, id));
    },
    async () => {
      await deleteSheetRows("certificates", (row) => Number(row.id) === id);
    },
  );
}

export async function getPublishedBlogPosts() {
  return withReadFallback(
    "getPublishedBlogPosts",
    async () =>
      (await requireDb())
        .select()
        .from(blogPosts)
        .where(eq(blogPosts.isPublished, 1))
        .orderBy(blogPosts.order, desc(blogPosts.publishedAt)),
    async () =>
      byOrder(
        asRows<typeof blogPosts.$inferSelect>(await readSheetTable("blogPosts")).filter(
          (row) => row.isPublished === 1,
        ),
      ),
    [],
  );
}

export async function getBlogPostBySlug(slug: string) {
  return withReadFallback(
    "getBlogPostBySlug",
    async () => {
      const result = await (await requireDb()).select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
      return result[0];
    },
    async () =>
      asRows<typeof blogPosts.$inferSelect>(await readSheetTable("blogPosts")).find((row) => row.slug === slug),
    undefined,
  );
}

export async function getBlogPostById(id: number) {
  return withReadFallback(
    "getBlogPostById",
    async () => {
      const result = await (await requireDb()).select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
      return result[0];
    },
    async () =>
      asRows<typeof blogPosts.$inferSelect>(await readSheetTable("blogPosts")).find((row) => row.id === id),
    undefined,
  );
}

export async function getAllBlogPosts() {
  return withReadFallback(
    "getAllBlogPosts",
    async () =>
      (await requireDb()).select().from(blogPosts).orderBy(blogPosts.order, desc(blogPosts.createdAt)),
    async () => byOrder(asRows<typeof blogPosts.$inferSelect>(await readSheetTable("blogPosts"))),
    [],
  );
}

export async function createBlogPost(data: InsertBlogPost) {
  await writeWithFallback(
    "createBlogPost",
    async () => {
      await (await requireDb()).insert(blogPosts).values(data);
    },
    async () => {
      await insertSheetRow("blogPosts", data as Record<string, unknown>);
    },
  );
}

export async function updateBlogPost(id: number, data: Partial<InsertBlogPost>) {
  await writeWithFallback(
    "updateBlogPost",
    async () => {
      await (await requireDb()).update(blogPosts).set(data).where(eq(blogPosts.id, id));
    },
    async () => {
      await updateSheetRow("blogPosts", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteBlogPost(id: number) {
  await writeWithFallback(
    "deleteBlogPost",
    async () => {
      await (await requireDb()).delete(blogPosts).where(eq(blogPosts.id, id));
    },
    async () => {
      await deleteSheetRows("blogPosts", (row) => Number(row.id) === id);
    },
  );
}

export async function subscribeToNewsletter(data: InsertNewsletterSubscriber) {
  await writeWithFallback(
    "subscribeToNewsletter",
    async () => {
      await (await requireDb())
        .insert(newsletterSubscribers)
        .values(data)
        .onConflictDoUpdate({
          target: newsletterSubscribers.email,
          set: {
            isActive: 1,
            updatedAt: new Date(),
          },
        });
    },
    async () => {
      const rows = await readSheetTable("newsletterSubscribers");
      const existing = rows.find((row) => row.email === data.email);
      if (existing) {
        await updateSheetRow("newsletterSubscribers", (row) => row.email === data.email, {
          isActive: 1,
          updatedAt: new Date(),
        });
        return;
      }
      await insertSheetRow("newsletterSubscribers", { ...data, isActive: data.isActive ?? 1 });
    },
  );
}

export async function getActiveNewsletterSubscribers() {
  return withReadFallback(
    "getActiveNewsletterSubscribers",
    async () =>
      (await requireDb())
        .select()
        .from(newsletterSubscribers)
        .where(eq(newsletterSubscribers.isActive, 1))
        .orderBy(desc(newsletterSubscribers.createdAt)),
    async () =>
      byCreatedAtDesc(
        asRows<typeof newsletterSubscribers.$inferSelect>(await readSheetTable("newsletterSubscribers")).filter(
          (row) => row.isActive === 1,
        ),
      ),
    [],
  );
}

export async function getApprovedTestimonials() {
  return withReadFallback(
    "getApprovedTestimonials",
    async () => (await requireDb()).select().from(testimonials).where(eq(testimonials.isApproved, 1)),
    async () =>
      asRows<typeof testimonials.$inferSelect>(await readSheetTable("testimonials")).filter(
        (row) => row.isApproved === 1,
      ),
    [],
  );
}

export async function getAllTestimonials() {
  return withReadFallback(
    "getAllTestimonials",
    async () => (await requireDb()).select().from(testimonials).orderBy(desc(testimonials.createdAt)),
    async () => byCreatedAtDesc(asRows<typeof testimonials.$inferSelect>(await readSheetTable("testimonials"))),
    [],
  );
}

export async function getPendingTestimonials() {
  return withReadFallback(
    "getPendingTestimonials",
    async () =>
      (await requireDb())
        .select()
        .from(testimonials)
        .where(eq(testimonials.isApproved, 0))
        .orderBy(desc(testimonials.createdAt)),
    async () =>
      byCreatedAtDesc(
        asRows<typeof testimonials.$inferSelect>(await readSheetTable("testimonials")).filter(
          (row) => row.isApproved === 0,
        ),
      ),
    [],
  );
}

export async function createTestimonial(data: InsertTestimonial) {
  await writeWithFallback(
    "createTestimonial",
    async () => {
      await (await requireDb()).insert(testimonials).values(data);
    },
    async () => {
      await insertSheetRow("testimonials", data as Record<string, unknown>);
    },
  );
}

export async function approveTestimonial(id: number) {
  await writeWithFallback(
    "approveTestimonial",
    async () => {
      await (await requireDb()).update(testimonials).set({ isApproved: 1 }).where(eq(testimonials.id, id));
    },
    async () => {
      await updateSheetRow("testimonials", (row) => Number(row.id) === id, { isApproved: 1 });
    },
  );
}

export async function updateTestimonial(id: number, data: Partial<InsertTestimonial>) {
  await writeWithFallback(
    "updateTestimonial",
    async () => {
      await (await requireDb()).update(testimonials).set(data).where(eq(testimonials.id, id));
    },
    async () => {
      await updateSheetRow("testimonials", (row) => Number(row.id) === id, data as Record<string, unknown>);
    },
  );
}

export async function deleteTestimonial(id: number) {
  await writeWithFallback(
    "deleteTestimonial",
    async () => {
      await (await requireDb()).delete(testimonials).where(eq(testimonials.id, id));
    },
    async () => {
      await deleteSheetRows("testimonials", (row) => Number(row.id) === id);
    },
  );
}

export async function getContactSubmissions() {
  return withReadFallback(
    "getContactSubmissions",
    async () => (await requireDb()).select().from(contactSubmissions).orderBy(desc(contactSubmissions.createdAt)),
    async () =>
      byCreatedAtDesc(asRows<typeof contactSubmissions.$inferSelect>(await readSheetTable("contactSubmissions"))),
    [],
  );
}

export async function createContactSubmission(data: InsertContactSubmission) {
  await writeWithFallback(
    "createContactSubmission",
    async () => {
      await (await requireDb()).insert(contactSubmissions).values(data);
    },
    async () => {
      await insertSheetRow("contactSubmissions", { ...data, isRead: data.isRead ?? 0 });
    },
  );
}

export async function markContactAsRead(id: number) {
  await writeWithFallback(
    "markContactAsRead",
    async () => {
      await (await requireDb()).update(contactSubmissions).set({ isRead: 1 }).where(eq(contactSubmissions.id, id));
    },
    async () => {
      await updateSheetRow("contactSubmissions", (row) => Number(row.id) === id, { isRead: 1 });
    },
  );
}

export async function markContactAsUnread(id: number) {
  await writeWithFallback(
    "markContactAsUnread",
    async () => {
      await (await requireDb()).update(contactSubmissions).set({ isRead: 0 }).where(eq(contactSubmissions.id, id));
    },
    async () => {
      await updateSheetRow("contactSubmissions", (row) => Number(row.id) === id, { isRead: 0 });
    },
  );
}

export async function deleteContactSubmission(id: number) {
  await writeWithFallback(
    "deleteContactSubmission",
    async () => {
      await (await requireDb()).delete(contactSubmissions).where(eq(contactSubmissions.id, id));
    },
    async () => {
      await deleteSheetRows("contactSubmissions", (row) => Number(row.id) === id);
    },
  );
}

export async function getRagKnowledgeBase() {
  return withReadFallback(
    "getRagKnowledgeBase",
    async () => (await requireDb()).select().from(ragKnowledgeBase).orderBy(desc(ragKnowledgeBase.createdAt)),
    async () =>
      byCreatedAtDesc(asRows<typeof ragKnowledgeBase.$inferSelect>(await readSheetTable("ragKnowledgeBase"))),
    [],
  );
}

export async function getRagChunksWithEmbeddings() {
  return withReadFallback(
    "getRagChunksWithEmbeddings",
    async () =>
      (await requireDb())
        .select()
        .from(ragKnowledgeBase)
        .where(isNotNull(ragKnowledgeBase.embedding))
        .orderBy(desc(ragKnowledgeBase.createdAt)),
    async () =>
      byCreatedAtDesc(
        asRows<typeof ragKnowledgeBase.$inferSelect>(await readSheetTable("ragKnowledgeBase")).filter(
          (row) => Boolean(row.embedding),
        ),
      ),
    [],
  );
}

export async function hasRagChunks() {
  return withReadFallback(
    "hasRagChunks",
    async () => {
      const rows = await (await requireDb()).select({ id: ragKnowledgeBase.id }).from(ragKnowledgeBase).limit(1);
      return rows.length > 0;
    },
    async () => (await readSheetTable("ragKnowledgeBase")).length > 0,
    false,
  );
}

export async function createRagChunk(data: InsertRagKnowledgeBase) {
  await writeWithFallback(
    "createRagChunk",
    async () => {
      await (await requireDb()).insert(ragKnowledgeBase).values(data);
    },
    async () => {
      await insertSheetRow("ragKnowledgeBase", data as Record<string, unknown>);
    },
  );
}

export async function deleteRagChunk(chunkId: string) {
  await writeWithFallback(
    "deleteRagChunk",
    async () => {
      await (await requireDb()).delete(ragKnowledgeBase).where(eq(ragKnowledgeBase.chunkId, chunkId));
    },
    async () => {
      await deleteSheetRows("ragKnowledgeBase", (row) => row.chunkId === chunkId);
    },
  );
}

export async function deleteStartupRagChunks() {
  const chunks = await getRagKnowledgeBase();
  const startupChunks = chunks.filter((chunk) => (chunk.metadata ?? "").includes('"source":"startup"'));

  for (const chunk of startupChunks) {
    await deleteRagChunk(chunk.chunkId);
  }

  return startupChunks.length;
}

export async function getLatestResumeAsset() {
  return withReadFallback(
    "getLatestResumeAsset",
    async () => {
      const result = await (await requireDb())
        .select({
          id: resumeAssets.id,
          fileName: resumeAssets.fileName,
          byteSize: resumeAssets.byteSize,
          createdAt: resumeAssets.createdAt,
        })
        .from(resumeAssets)
        .orderBy(desc(resumeAssets.createdAt))
        .limit(1);
      return result[0];
    },
    async () => {
      const latest = byCreatedAtDesc(
        asRows<typeof resumeAssets.$inferSelect>(await readSheetTable("resumeAssets")),
      )[0];
      if (!latest) return undefined;
      return {
        id: latest.id,
        fileName: latest.fileName,
        byteSize: latest.byteSize,
        createdAt: latest.createdAt,
      };
    },
    undefined,
  );
}

export async function getLatestResumeAssetFile() {
  return withReadFallback(
    "getLatestResumeAssetFile",
    async () => {
      const result = await (await requireDb())
        .select()
        .from(resumeAssets)
        .orderBy(desc(resumeAssets.createdAt))
        .limit(1);
      return result[0];
    },
    async () =>
      byCreatedAtDesc(asRows<typeof resumeAssets.$inferSelect>(await readSheetTable("resumeAssets")))[0],
    undefined,
  );
}

export async function createResumeAsset(data: InsertResumeAsset) {
  return writeWithFallback(
    "createResumeAsset",
    async () => {
      const result = await (await requireDb()).insert(resumeAssets).values(data).returning();
      return result[0];
    },
    async () => asRows<typeof resumeAssets.$inferSelect>([await insertSheetRow("resumeAssets", data as Record<string, unknown>)])[0],
  );
}

export async function createChatLog(data: InsertChatLog) {
  await writeWithFallback(
    "createChatLog",
    async () => {
      await (await requireDb()).insert(chatLogs).values(data);
    },
    async () => {
      await insertSheetRow("chatLogs", data as Record<string, unknown>);
    },
  );
}

export async function getChatLogs() {
  return withReadFallback(
    "getChatLogs",
    async () => (await requireDb()).select().from(chatLogs).orderBy(desc(chatLogs.createdAt)),
    async () => byCreatedAtDesc(asRows<typeof chatLogs.$inferSelect>(await readSheetTable("chatLogs"))),
    [],
  );
}

export async function createResumeAnalyzerLog(data: InsertResumeAnalyzerLog) {
  await writeWithFallback(
    "createResumeAnalyzerLog",
    async () => {
      await (await requireDb()).insert(resumeAnalyzerLogs).values(data);
    },
    async () => {
      await insertSheetRow("resumeAnalyzerLogs", data as Record<string, unknown>);
    },
  );
}
