import { lookup } from "node:dns/promises";
import net from "node:net";

net.setDefaultAutoSelectFamily(false);
import { eq, desc, isNotNull } from "drizzle-orm";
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

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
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
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getProjects() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(projects).orderBy(projects.order);
}

export async function getProjectById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return result[0];
}

export async function createProject(data: InsertProject) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(projects).values(data);
}

export async function updateProject(id: number, data: Partial<InsertProject>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(projects).set(data).where(eq(projects.id, id));
}

export async function deleteProject(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(projects).where(eq(projects.id, id));
}

export async function getSkills() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(skills).orderBy(skills.order);
}

export async function createSkill(data: InsertSkill) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(skills).values(data);
}

export async function updateSkill(id: number, data: Partial<InsertSkill>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(skills).set(data).where(eq(skills.id, id));
}

export async function deleteSkill(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(skills).where(eq(skills.id, id));
}

export async function getExperiences() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(experiences).orderBy(experiences.order);
}

export async function createExperience(data: InsertExperience) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(experiences).values(data);
}

export async function updateExperience(id: number, data: Partial<InsertExperience>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(experiences).set(data).where(eq(experiences.id, id));
}

export async function deleteExperience(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(experiences).where(eq(experiences.id, id));
}

export async function getCertificates() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(certificates).orderBy(certificates.order);
}

export async function createCertificate(data: InsertCertificate) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(certificates).values(data);
}

export async function updateCertificate(id: number, data: Partial<InsertCertificate>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(certificates).set(data).where(eq(certificates.id, id));
}

export async function deleteCertificate(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(certificates).where(eq(certificates.id, id));
}

export async function getPublishedBlogPosts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(blogPosts).where(eq(blogPosts.isPublished, 1)).orderBy(blogPosts.order, desc(blogPosts.publishedAt));
}

export async function getBlogPostBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  return result[0];
}

export async function getBlogPostById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
  return result[0];
}

export async function getAllBlogPosts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(blogPosts).orderBy(blogPosts.order, desc(blogPosts.createdAt));
}

export async function createBlogPost(data: InsertBlogPost) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(blogPosts).values(data);
}

export async function updateBlogPost(id: number, data: Partial<InsertBlogPost>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(blogPosts).set(data).where(eq(blogPosts.id, id));
}

export async function deleteBlogPost(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(blogPosts).where(eq(blogPosts.id, id));
}

export async function subscribeToNewsletter(data: InsertNewsletterSubscriber) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(newsletterSubscribers).values(data).onConflictDoUpdate({
    target: newsletterSubscribers.email,
    set: {
      isActive: 1,
      updatedAt: new Date(),
    },
  });
}

export async function getActiveNewsletterSubscribers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(newsletterSubscribers)
    .where(eq(newsletterSubscribers.isActive, 1))
    .orderBy(desc(newsletterSubscribers.createdAt));
}

export async function getApprovedTestimonials() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(testimonials).where(eq(testimonials.isApproved, 1));
}

export async function getAllTestimonials() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(testimonials).orderBy(desc(testimonials.createdAt));
}

export async function getPendingTestimonials() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(testimonials).where(eq(testimonials.isApproved, 0)).orderBy(desc(testimonials.createdAt));
}

export async function createTestimonial(data: InsertTestimonial) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(testimonials).values(data);
}

export async function approveTestimonial(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(testimonials).set({ isApproved: 1 }).where(eq(testimonials.id, id));
}

export async function updateTestimonial(id: number, data: Partial<InsertTestimonial>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(testimonials).set(data).where(eq(testimonials.id, id));
}

export async function deleteTestimonial(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(testimonials).where(eq(testimonials.id, id));
}

export async function getContactSubmissions() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(contactSubmissions).orderBy(desc(contactSubmissions.createdAt));
}

export async function createContactSubmission(data: InsertContactSubmission) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(contactSubmissions).values(data);
}

export async function markContactAsRead(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(contactSubmissions).set({ isRead: 1 }).where(eq(contactSubmissions.id, id));
}

export async function markContactAsUnread(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(contactSubmissions).set({ isRead: 0 }).where(eq(contactSubmissions.id, id));
}

export async function deleteContactSubmission(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(contactSubmissions).where(eq(contactSubmissions.id, id));
}

export async function getRagKnowledgeBase() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(ragKnowledgeBase).orderBy(desc(ragKnowledgeBase.createdAt));
}

export async function getRagChunksWithEmbeddings() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(ragKnowledgeBase)
    .where(isNotNull(ragKnowledgeBase.embedding))
    .orderBy(desc(ragKnowledgeBase.createdAt));
}

export async function hasRagChunks() {
  const db = await getDb();
  if (!db) return false;
  const rows = await db.select({ id: ragKnowledgeBase.id }).from(ragKnowledgeBase).limit(1);
  return rows.length > 0;
}

export async function createRagChunk(data: InsertRagKnowledgeBase) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(ragKnowledgeBase).values(data);
}

export async function deleteRagChunk(chunkId: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(ragKnowledgeBase).where(eq(ragKnowledgeBase.chunkId, chunkId));
}

export async function getLatestResumeAsset() {
  const db = await getDb();
  if (!db) return undefined;
  try {
    const result = await db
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
  } catch (error) {
    console.warn("[Database] Cannot get resume asset:", error);
    return undefined;
  }
}

export async function getLatestResumeAssetFile() {
  const db = await getDb();
  if (!db) return undefined;
  try {
    const result = await db.select().from(resumeAssets).orderBy(desc(resumeAssets.createdAt)).limit(1);
    return result[0];
  } catch (error) {
    console.warn("[Database] Cannot get resume asset file:", error);
    return undefined;
  }
}

export async function createResumeAsset(data: InsertResumeAsset) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(resumeAssets).values(data).returning();
  return result[0];
}

export async function createChatLog(data: InsertChatLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(chatLogs).values(data);
}

export async function getChatLogs() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatLogs).orderBy(desc(chatLogs.createdAt));
}

export async function createResumeAnalyzerLog(data: InsertResumeAnalyzerLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(resumeAnalyzerLogs).values(data);
}
