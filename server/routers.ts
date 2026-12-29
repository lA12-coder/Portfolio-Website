import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import {
  adminCredentialsConfigured,
  adminOpenId,
  clearLoginFailures,
  credentialsMatch,
  loginAttemptAllowed,
  recordLoginFailure,
  syntheticAdminUser,
} from "./adminAuth";
import {
  isAllowedAdminEmail,
  neonAdminOpenId,
  verifyNeonAuthToken,
} from "./neonAuth";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import {
  getUserByOpenId,
  upsertUser,
  getProjects,
  getPublicProjects,
  getProjectGithubRefs,
  getSkills,
  getExperiences,
  getCertificates,
  getPublicCertificates,
  getPublishedBlogPosts,
  getBlogPostBySlug,
  getBlogPostById,
  getAllBlogPosts,
  subscribeToNewsletter,
  getActiveNewsletterSubscribers,
  getApprovedTestimonials,
  getAllTestimonials,
  createContactSubmission,
  createProject,
  updateProject,
  deleteProject,
  createSkill,
  updateSkill,
  deleteSkill,
  createExperience,
  updateExperience,
  deleteExperience,
  createCertificate,
  updateCertificate,
  deleteCertificate,
  createBlogPost,
  updateBlogPost,
  deleteBlogPost,
  createTestimonial,
  updateTestimonial,
  getContactSubmissions,
  markContactAsRead,
  markContactAsUnread,
  deleteContactSubmission,
  getPendingTestimonials,
  approveTestimonial,
  deleteTestimonial,
  getChatLogs,
  getRagKnowledgeBase,
  createRagChunk,
  deleteRagChunk,
  getLatestResumeAsset,
  createResumeAsset,
  createChatLog,
  createResumeAnalyzerLog,
} from "./db";
import { notifyNewsletterSubscribers, notifyOwner } from "./_core/notification";
import { invokeLLM } from "./_core/llm";
import { cached, invalidateCache } from "./_core/cache";
import { peekGithubRepoPrivate, withGithubVisibility } from "./githubRepo";
import { invalidatePublicMedia, toPublicImageUrl } from "./publicMedia";
import {
  chunkText,
  generateChunkId,
  generateEmbedding,
  getLabKnowledgeChunks,
  searchKnowledgeBase,
  searchTextChunks,
} from "./rag";
import {
  analyzeJobDescription,
  blogPostValues,
  fallbackRagAnswer,
} from "./portfolioLogic";

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN" });
  }

  return next({ ctx });
});

const projectImageUrlSchema = z
  .string()
  .refine(
    (value) => {
      if (value === "") return true;

      if (/^data:image\/(?:avif|gif|jpe?g|png|svg\+xml|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) {
        return true;
      }

      if (/^\/uploads\/projects\/[a-z0-9][a-z0-9._-]*\.(avif|gif|jpe?g|png|svg|webp)$/i.test(value)) {
        return true;
      }

      return z.string().url().safeParse(value).success;
    },
    { message: "Use a valid image URL or upload a project image." }
  );

const projectInputSchema = z.object({
  title: z.string().min(2).max(255),
  description: z.string().min(10),
  category: z.string().min(2).max(120),
  technologies: z.array(z.string().min(1).max(60)).min(1).max(20),
  imageUrl: projectImageUrlSchema.optional(),
  projectUrl: z.string().url().optional().or(z.literal("")),
  githubUrl: z.string().url().optional().or(z.literal("")),
  order: z.number().int().min(0).max(999).default(0),
});

const testimonialInputSchema = z.object({
  authorName: z.string().min(2).max(255),
  authorTitle: z.string().min(2).max(255),
  authorCompany: z.string().min(2).max(255),
  content: z.string().min(10),
  rating: z.number().int().min(1).max(5).default(5),
  isApproved: z.number().int().min(0).max(1).default(0),
});

const skillInputSchema = z.object({
  name: z.string().min(1).max(255),
  percentage: z.number().int().min(0).max(100),
  category: z.string().min(1).max(120).default("Technical"),
  order: z.number().int().min(0).max(999).default(0),
});

const experienceInputSchema = z.object({
  title: z.string().min(2).max(255),
  organization: z.string().min(2).max(255),
  location: z.string().max(255).optional().or(z.literal("")),
  startDate: z.string().min(2).max(80),
  endDate: z.string().min(2).max(80),
  description: z.string().min(10),
  technologies: z.array(z.string().min(1).max(60)).max(20).default([]),
  order: z.number().int().min(0).max(999).default(0),
});

const certificateImageUrlSchema = z
  .string()
  .refine(
    (value) => {
      if (value === "") return true;

      if (/^data:image\/(?:avif|gif|jpe?g|png|svg\+xml|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) {
        return true;
      }

      if (/^\/uploads\/certificates\/[a-z0-9][a-z0-9._-]*\.(avif|gif|jpe?g|png|svg|webp)$/i.test(value)) {
        return true;
      }

      return z.string().url().safeParse(value).success;
    },
    { message: "Use a valid image URL or upload a certificate image." }
  );

const certificateInputSchema = z.object({
  title: z.string().min(2).max(255),
  issuer: z.string().max(255).optional().or(z.literal("")),
  issuedDate: z.string().min(2).max(80),
  description: z.string().min(10),
  tags: z.array(z.string().min(1).max(60)).max(8).default([]),
  imageUrl: certificateImageUrlSchema.optional(),
  certificateUrl: z.string().url().optional().or(z.literal("")),
  order: z.number().int().min(0).max(999).default(0),
});

const blogPostInputSchema = z.object({
  title: z.string().min(2).max(255),
  slug: z.string().min(2).max(180),
  excerpt: z.string().min(10).max(700),
  content: z.string().min(20),
  coverImageUrl: projectImageUrlSchema.optional(),
  tags: z.array(z.string().min(1).max(60)).max(12).default([]),
  isPublished: z.number().int().min(0).max(1).default(0),
  publishedAt: z.string().optional().or(z.literal("")),
  order: z.number().int().min(0).max(999).default(0),
});

const maxResumePdfBytes = 8 * 1024 * 1024;
const resumePdfUrl = "/api/resume/pdf";
const publicCacheKeys = [
  "portfolio:projects",
  "portfolio:skills",
  "portfolio:experiences",
  "portfolio:certificates",
  "portfolio:blog-posts",
  "portfolio:testimonials",
  "portfolio:resume",
];

async function invalidatePublicPortfolioCache(...keys: string[]) {
  await invalidateCache(keys.length > 0 ? keys : publicCacheKeys);
}

const resumePdfDataUrlSchema = z.string().refine(
  (value) => /^data:application\/pdf;base64,[a-z0-9+/=\s]+$/i.test(value),
  { message: "Upload a valid PDF file." }
);

function resumeResponse(asset: Awaited<ReturnType<typeof getLatestResumeAsset>>) {
  if (!asset) {
    return null;
  }

  return {
    source: "admin" as const,
    fileName: asset.fileName,
    url: resumePdfUrl,
    byteSize: asset.byteSize,
    updatedAt: asset.createdAt.toISOString(),
  };
}

function projectValues(input: z.infer<typeof projectInputSchema>) {
  return {
    ...input,
    imageUrl: input.imageUrl || null,
    projectUrl: input.projectUrl || null,
    githubUrl: input.githubUrl || null,
    technologies: JSON.stringify(input.technologies),
  };
}

function experienceValues(input: z.infer<typeof experienceInputSchema>) {
  return {
    ...input,
    location: input.location || null,
    technologies: JSON.stringify(input.technologies),
  };
}

function certificateValues(input: z.infer<typeof certificateInputSchema>) {
  return {
    ...input,
    issuer: input.issuer || null,
    imageUrl: input.imageUrl || null,
    certificateUrl: input.certificateUrl || null,
    tags: JSON.stringify(input.tags),
  };
}

async function notifySubscribersForPost(post: { title: string; excerpt: string; slug: string; isPublished: number | null }) {
  if (post.isPublished !== 1) return;

  const subscribers = await getActiveNewsletterSubscribers();
  await notifyNewsletterSubscribers(subscribers, {
    title: post.title,
    excerpt: post.excerpt,
    slug: post.slug,
  });
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    login: publicProcedure
      .input(z.object({
        username: z.string().trim().min(1).max(80),
        password: z.string().min(1).max(200),
      }))
      .mutation(async ({ ctx, input }) => {
        if (!adminCredentialsConfigured()) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Admin login is not configured.",
          });
        }

        const attemptKey = ctx.req.ip || ctx.req.socket.remoteAddress || "unknown";
        if (!loginAttemptAllowed(attemptKey)) {
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: "Too many sign-in attempts. Try again later.",
          });
        }

        if (!credentialsMatch(input.username, input.password)) {
          recordLoginFailure(attemptKey);
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Invalid username or password.",
          });
        }

        clearLoginFailures(attemptKey);

        const signedInAt = new Date();
        const openId = adminOpenId();
        let user = syntheticAdminUser(signedInAt);

        try {
          await upsertUser({
            openId,
            name: input.username,
            email: null,
            loginMethod: "password",
            role: "admin",
            lastSignedIn: signedInAt,
          });
          const stored = await getUserByOpenId(openId);
          if (stored) user = { ...stored, role: "admin", loginMethod: "password" };
        } catch (error) {
          console.warn("[Auth] Signed in with the local admin account because the database is unavailable", String(error));
        }

        const sessionToken = await sdk.createSessionToken(openId, {
          name: user.name || input.username,
          email: user.email,
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return user;
      }),
    neonLogin: publicProcedure
      .input(z.object({
        token: z.string().min(1),
      }))
      .mutation(async ({ ctx, input }) => {
        const identity = await verifyNeonAuthToken(input.token);
        if (!identity) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Google sign-in could not be verified.",
          });
        }

        if (!isAllowedAdminEmail(identity.email)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This Google account is not allowed to open the admin dashboard.",
          });
        }

        const signedInAt = new Date();
        const openId = neonAdminOpenId(identity.id);
        let user = {
          id: 0,
          openId,
          name: identity.name,
          email: identity.email,
          loginMethod: "google",
          role: "admin" as const,
          createdAt: signedInAt,
          updatedAt: signedInAt,
          lastSignedIn: signedInAt,
        };

        try {
          await upsertUser({
            openId,
            name: identity.name,
            email: identity.email,
            loginMethod: "google",
            role: "admin",
            lastSignedIn: signedInAt,
          });
          const stored = await getUserByOpenId(openId);
          if (stored) {
            user = {
              ...stored,
              name: stored.name || identity.name,
              email: stored.email || identity.email,
              role: "admin",
              loginMethod: "google",
            };
          }
        } catch (error) {
          console.warn("[Auth] Signed in with Neon Auth because the database is unavailable", String(error));
        }

        const sessionToken = await sdk.createSessionToken(openId, {
          name: user.name || identity.name,
          email: user.email,
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return user;
      }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  portfolio: router({
    getProjects: publicProcedure.query(async () => {
      const projects = await cached("portfolio:projects", 300, async () => {
        const rows = await getPublicProjects();
        return rows.map((project) => ({
          ...project,
          imageUrl: toPublicImageUrl("projects", project.id, project.imageUrl, project.updatedAt),
        }));
      });

      return projects.map((project) => ({
        ...project,
        githubPrivate: peekGithubRepoPrivate(project.githubUrl),
      }));
    }),
    getProjectVisibility: publicProcedure.query(async () => {
      const projects = await getProjectGithubRefs();
      const visible = await withGithubVisibility(projects);
      return visible.map((project) => ({
        id: project.id,
        githubPrivate: project.githubPrivate,
      }));
    }),
    getSkills: publicProcedure.query(async () => {
      return cached("portfolio:skills", 300, getSkills);
    }),
    getExperiences: publicProcedure.query(async () => {
      return cached("portfolio:experiences", 300, getExperiences);
    }),
    getCertificates: publicProcedure.query(async () => {
      return cached("portfolio:certificates", 300, async () => {
        const rows = await getPublicCertificates();
        return rows.map((certificate) => ({
          ...certificate,
          imageUrl: toPublicImageUrl("certificates", certificate.id, certificate.imageUrl, certificate.updatedAt),
        }));
      });
    }),
    getBlogPosts: publicProcedure.query(async () => {
      return cached("portfolio:blog-posts", 300, getPublishedBlogPosts);
    }),
    getBlogPostBySlug: publicProcedure
      .input(z.object({ slug: z.string().min(1).max(180) }))
      .query(async ({ input }) => {
        const post = await getBlogPostBySlug(input.slug);

        if (!post || post.isPublished !== 1) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Blog post not found." });
        }

        return post;
      }),
    getTestimonials: publicProcedure.query(async () => {
      return cached("portfolio:testimonials", 300, getApprovedTestimonials);
    }),
    getResume: publicProcedure.query(async () => {
      return cached("portfolio:resume", 300, async () => resumeResponse(await getLatestResumeAsset()));
    }),
  }),
  newsletter: router({
    subscribe: publicProcedure
      .input(z.object({
        email: z.string().trim().email().max(320),
      }))
      .mutation(async ({ input }) => {
        await subscribeToNewsletter({
          email: input.email.toLowerCase(),
          isActive: 1,
        });

        await notifyOwner({
          title: "New Newsletter Subscriber",
          content: `${input.email.toLowerCase()} subscribed to blog updates.`,
          replyTo: input.email.toLowerCase(),
        });

        return { success: true };
      }),
  }),
  contact: router({
    submit: publicProcedure
      .input(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        message: z.string().min(10),
      }))
      .mutation(async ({ input }) => {
        await createContactSubmission(input);
        await notifyOwner({
          title: "New Contact Form Submission",
          content: `From: ${input.name} (${input.email})\n\n${input.message}`,
          replyTo: input.email,
        });
        return { success: true };
      }),
  }),
  feedback: router({
    submit: publicProcedure
      .input(z.object({
        name: z.string().min(1),
        email: z.string().email(),
        company: z.string().optional(),
        rating: z.number().min(1).max(5),
        feedback: z.string().min(10),
      }))
      .mutation(async ({ input }) => {
        await createTestimonial({
          authorName: input.name,
          authorTitle: input.company || "Client",
          authorCompany: input.company || "Independent",
          content: input.feedback,
          rating: input.rating,
          isApproved: 0,
        });
        await notifyOwner({
          title: "New Feedback Submission",
          content: `From: ${input.name}\nRating: ${input.rating}/5\n\n${input.feedback}`,
        });
        await invalidateCache(["portfolio:testimonials"]);
        return { success: true };
      }),
  }),
  rag: router({
    chat: publicProcedure
      .input(z.object({
        question: z.string().min(2).max(1000),
        visitorId: z.string().min(1).max(128),
      }))
      .mutation(async ({ input }) => {
        const chunks = await getLabKnowledgeChunks();
        let retrievedChunks: Array<{ chunkId?: string; content: string; similarity?: number }> = [];

        if (chunks.length > 0) {
          try {
            const hasEmbeddings = chunks.some((chunk) => Boolean(chunk.embedding));
            if (hasEmbeddings) {
              const questionEmbedding = await generateEmbedding(input.question);
              retrievedChunks = await searchKnowledgeBase(questionEmbedding, 5);
            }
          } catch (error) {
            console.warn("[RAG] Vector search unavailable, using text fallback:", error);
          }

          if (retrievedChunks.length === 0) {
            retrievedChunks = searchTextChunks(input.question, chunks, 5);
          }

          if (retrievedChunks.length === 0) {
            retrievedChunks = chunks.slice(0, 5);
          }
        }

        const context = retrievedChunks.map((chunk) => chunk.content).join("\n\n");
        let answer = fallbackRagAnswer(input.question, context);

        if (context.trim()) {
          try {
            const response = await invokeLLM({
              messages: [
                {
                  role: "system",
                  content: "You are Lidet Admassu's portfolio assistant. Answer using only the provided context. Be concise, warm, accurate, and transparent if the context does not contain an answer.",
                },
                {
                  role: "user",
                  content: `Context about Lidet:\n${context}\n\nVisitor question: ${input.question}`,
                },
              ],
              max_tokens: 500,
            });

            const content = response.choices[0]?.message.content;
            if (typeof content === "string" && content.trim()) {
              answer = content.trim();
            }
          } catch (error) {
            console.warn("[RAG] LLM unavailable, using fallback answer:", error);
          }
        }

        try {
          await createChatLog({
            visitorId: input.visitorId,
            question: input.question,
            answer,
          });
        } catch (error) {
          console.warn("[RAG] Failed to log chat:", error);
        }

        return {
          answer,
          sources: retrievedChunks.map((chunk) => ({
            chunkId: chunk.chunkId ?? "profile",
            preview: chunk.content.slice(0, 140),
            score: chunk.similarity ?? null,
          })),
        };
      }),
  }),
  resumeAnalyzer: router({
    analyze: publicProcedure
      .input(z.object({
        jobDescription: z.string().min(100).max(12000),
        visitorId: z.string().min(1),
      }))
      .mutation(async ({ input }) => {
        const chunks = await getLabKnowledgeChunks();
        const profile = chunks.map((chunk) => chunk.content).join("\n\n");
        let result = analyzeJobDescription(input.jobDescription, profile);

        if (profile.trim()) {
        try {
          const response = await invokeLLM({
            messages: [
              {
                role: "system",
                content: "Analyze how well Lidet Admassu matches a job description. Return practical, honest JSON. Do not invent experience.",
              },
              {
                role: "user",
                content: `Candidate profile:\n${profile}\n\nJob description:\n${input.jobDescription}`,
              },
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "resume_match_analysis",
                schema: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    matchScore: { type: "number", minimum: 0, maximum: 100 },
                    matchedKeywords: { type: "array", items: { type: "string" } },
                    skillGaps: { type: "array", items: { type: "string" } },
                    pitch: { type: "string" },
                  },
                  required: ["matchScore", "matchedKeywords", "skillGaps", "pitch"],
                },
              },
            },
            max_tokens: 700,
          });

          const content = response.choices[0]?.message.content;
          if (typeof content === "string") {
            const parsed = JSON.parse(content);
            result = {
              matchScore: Math.max(0, Math.min(100, Math.round(Number(parsed.matchScore) || result.matchScore))),
              matchedKeywords: Array.isArray(parsed.matchedKeywords) ? parsed.matchedKeywords.slice(0, 16) : result.matchedKeywords,
              skillGaps: Array.isArray(parsed.skillGaps) ? parsed.skillGaps.slice(0, 10) : result.skillGaps,
              pitch: typeof parsed.pitch === "string" ? parsed.pitch : result.pitch,
            };
          }
        } catch (error) {
          console.warn("[ResumeAnalyzer] LLM unavailable, using deterministic analysis:", error);
        }
        }

        try {
          await createResumeAnalyzerLog({
            visitorId: input.visitorId,
            jobDescription: input.jobDescription,
            matchScore: result.matchScore,
            analysis: JSON.stringify(result),
          });
        } catch (error) {
          console.warn("[ResumeAnalyzer] Failed to log analysis:", error);
        }

        return result;
      }),
  }),
  admin: router({
    getProjects: adminProcedure.query(async () => {
      return withGithubVisibility(await getProjects());
    }),
    createProject: adminProcedure
      .input(projectInputSchema)
      .mutation(async ({ input }) => {
        await createProject(projectValues(input));
        invalidatePublicMedia("projects");
        await invalidatePublicPortfolioCache("portfolio:projects", "portfolio:projects:visibility");
        return { success: true };
      }),
    updateProject: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: projectInputSchema }))
      .mutation(async ({ input }) => {
        await updateProject(input.id, projectValues(input.data));
        invalidatePublicMedia("projects", input.id);
        await invalidatePublicPortfolioCache("portfolio:projects", "portfolio:projects:visibility");
        return { success: true };
      }),
    deleteProject: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteProject(input.id);
        invalidatePublicMedia("projects", input.id);
        await invalidatePublicPortfolioCache("portfolio:projects", "portfolio:projects:visibility");
        return { success: true };
      }),
    getTestimonials: adminProcedure.query(async () => {
      return getAllTestimonials();
    }),
    createTestimonial: adminProcedure
      .input(testimonialInputSchema)
      .mutation(async ({ input }) => {
        await createTestimonial(input);
        await invalidatePublicPortfolioCache("portfolio:testimonials");
        return { success: true };
      }),
    updateTestimonial: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: testimonialInputSchema }))
      .mutation(async ({ input }) => {
        await updateTestimonial(input.id, input.data);
        await invalidatePublicPortfolioCache("portfolio:testimonials");
        return { success: true };
      }),
    deleteTestimonial: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteTestimonial(input.id);
        await invalidatePublicPortfolioCache("portfolio:testimonials");
        return { success: true };
      }),
    getSkills: adminProcedure.query(async () => {
      return getSkills();
    }),
    createSkill: adminProcedure
      .input(skillInputSchema)
      .mutation(async ({ input }) => {
        await createSkill(input);
        await invalidatePublicPortfolioCache("portfolio:skills");
        return { success: true };
      }),
    updateSkill: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: skillInputSchema }))
      .mutation(async ({ input }) => {
        await updateSkill(input.id, input.data);
        await invalidatePublicPortfolioCache("portfolio:skills");
        return { success: true };
      }),
    deleteSkill: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteSkill(input.id);
        await invalidatePublicPortfolioCache("portfolio:skills");
        return { success: true };
      }),
    getExperiences: adminProcedure.query(async () => {
      return getExperiences();
    }),
    createExperience: adminProcedure
      .input(experienceInputSchema)
      .mutation(async ({ input }) => {
        await createExperience(experienceValues(input));
        await invalidatePublicPortfolioCache("portfolio:experiences");
        return { success: true };
      }),
    updateExperience: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: experienceInputSchema }))
      .mutation(async ({ input }) => {
        await updateExperience(input.id, experienceValues(input.data));
        await invalidatePublicPortfolioCache("portfolio:experiences");
        return { success: true };
      }),
    deleteExperience: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteExperience(input.id);
        await invalidatePublicPortfolioCache("portfolio:experiences");
        return { success: true };
      }),
    getCertificates: adminProcedure.query(async () => {
      return getCertificates();
    }),
    createCertificate: adminProcedure
      .input(certificateInputSchema)
      .mutation(async ({ input }) => {
        await createCertificate(certificateValues(input));
        invalidatePublicMedia("certificates");
        await invalidatePublicPortfolioCache("portfolio:certificates");
        return { success: true };
      }),
    updateCertificate: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: certificateInputSchema }))
      .mutation(async ({ input }) => {
        await updateCertificate(input.id, certificateValues(input.data));
        invalidatePublicMedia("certificates", input.id);
        await invalidatePublicPortfolioCache("portfolio:certificates");
        return { success: true };
      }),
    deleteCertificate: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteCertificate(input.id);
        invalidatePublicMedia("certificates", input.id);
        await invalidatePublicPortfolioCache("portfolio:certificates");
        return { success: true };
      }),
    getBlogPosts: adminProcedure.query(async () => {
      return getAllBlogPosts();
    }),
    createBlogPost: adminProcedure
      .input(blogPostInputSchema)
      .mutation(async ({ input }) => {
        const values = blogPostValues(input);
        await createBlogPost(values);
        await notifySubscribersForPost(values);
        await invalidatePublicPortfolioCache("portfolio:blog-posts");
        return { success: true };
      }),
    updateBlogPost: adminProcedure
      .input(z.object({ id: z.number().int().positive(), data: blogPostInputSchema }))
      .mutation(async ({ input }) => {
        const existingPost = await getBlogPostById(input.id);
        const values = blogPostValues(input.data);
        await updateBlogPost(input.id, values);

        if (values.isPublished === 1 && existingPost?.isPublished !== 1) {
          await notifySubscribersForPost(values);
        }

        await invalidatePublicPortfolioCache("portfolio:blog-posts");
        return { success: true };
      }),
    deleteBlogPost: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ input }) => {
        await deleteBlogPost(input.id);
        await invalidatePublicPortfolioCache("portfolio:blog-posts");
        return { success: true };
      }),
    getContactSubmissions: adminProcedure.query(async () => {
      return getContactSubmissions();
    }),
    markContactAsRead: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await markContactAsRead(input.id);
        return { success: true };
      }),
    markContactAsUnread: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await markContactAsUnread(input.id);
        return { success: true };
      }),
    deleteContactSubmission: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteContactSubmission(input.id);
        return { success: true };
      }),
    getPendingTestimonials: adminProcedure.query(async () => {
      return getPendingTestimonials();
    }),
    approveTestimonial: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await approveTestimonial(input.id);
        await invalidatePublicPortfolioCache("portfolio:testimonials");
        return { success: true };
      }),
    rejectTestimonial: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteTestimonial(input.id);
        await invalidatePublicPortfolioCache("portfolio:testimonials");
        return { success: true };
      }),
    getChatLogs: adminProcedure.query(async () => {
      return getChatLogs();
    }),
    getRagKnowledgeBase: adminProcedure.query(async () => {
      return getRagKnowledgeBase();
    }),
    getResume: adminProcedure.query(async () => {
      return resumeResponse(await getLatestResumeAsset());
    }),
    uploadResumePdf: adminProcedure
      .input(z.object({
        fileName: z.string().min(1).max(255),
        dataUrl: resumePdfDataUrlSchema,
      }))
      .mutation(async ({ input }) => {
        const [, base64] = input.dataUrl.split(",");
        const normalizedBase64 = base64.replace(/\s/g, "");
        const byteSize = Buffer.from(normalizedBase64, "base64").length;

        if (byteSize === 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Resume PDF is empty." });
        }

        if (byteSize > maxResumePdfBytes) {
          throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Resume PDF must be 8MB or smaller." });
        }

        const asset = await createResumeAsset({
          fileName: input.fileName,
          dataUrl: `data:application/pdf;base64,${normalizedBase64}`,
          byteSize,
        });

        await invalidatePublicPortfolioCache("portfolio:resume");
        return resumeResponse(asset);
      }),
    uploadRagContent: adminProcedure
      .input(z.object({
        content: z.string().min(20),
      }))
      .mutation(async ({ input }) => {
        const chunks = chunkText(input.content, 500);
        const timestamp = Date.now();

        for (let index = 0; index < chunks.length; index += 1) {
          let embedding: string | null = null;

          try {
            embedding = JSON.stringify(await generateEmbedding(chunks[index]));
          } catch (error) {
            console.warn("[RAG] Chunk saved without embedding:", error);
          }

          await createRagChunk({
            chunkId: generateChunkId(index, timestamp),
            content: chunks[index],
            embedding,
            metadata: JSON.stringify({
              type: "resume",
              source: "admin-upload",
              chunkIndex: index,
              totalChunks: chunks.length,
            }),
          });
        }

        return { success: true, chunksCreated: chunks.length };
      }),
    deleteRagChunk: adminProcedure
      .input(z.object({ chunkId: z.string().min(1) }))
      .mutation(async ({ input }) => {
        await deleteRagChunk(input.chunkId);
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
