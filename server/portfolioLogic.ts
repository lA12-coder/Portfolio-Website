import { TRPCError } from "@trpc/server";

export const technicalKeywords = [
  "react",
  "typescript",
  "javascript",
  "html",
  "css",
  "tailwind",
  "django",
  "node",
  "express",
  "mysql",
  "postgresql",
  "rest",
  "api",
  "authentication",
  "authorization",
  "docker",
  "aws",
  "next.js",
  "vite",
  "python",
  "ai",
  "llm",
  "rag",
  "embeddings",
  "frontend",
  "backend",
  "full-stack",
  "ui/ux",
];

export type BlogPostFormInput = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImageUrl?: string;
  tags: string[];
  isPublished: number;
  publishedAt?: string;
  order: number;
};

export function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export function blogPostValues(input: BlogPostFormInput) {
  const normalizedSlug = slugify(input.slug || input.title);

  if (!normalizedSlug) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Blog post slug must contain at least one letter or number.",
    });
  }

  const publishedAt = input.isPublished
    ? input.publishedAt
      ? new Date(input.publishedAt)
      : new Date()
    : input.publishedAt
      ? new Date(input.publishedAt)
      : null;

  if (publishedAt && Number.isNaN(publishedAt.getTime())) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Published date is invalid.",
    });
  }

  return {
    title: input.title,
    slug: normalizedSlug,
    excerpt: input.excerpt,
    content: input.content,
    coverImageUrl: input.coverImageUrl || null,
    tags: JSON.stringify(input.tags),
    isPublished: input.isPublished,
    publishedAt,
    order: input.order,
  };
}

export function fallbackRagAnswer(question: string, context: string) {
  const normalized = question.toLowerCase();

  if (normalized.includes("contact") || normalized.includes("email") || normalized.includes("phone")) {
    return "You can reach Lidet at lidetadmassu217@outlook.com or +251-931460438. She is based in Addis Ababa, Ethiopia.";
  }

  if (!context.trim()) {
    return "The portfolio knowledge base has no saved content yet, so I can only answer from the published site once that content is added.";
  }

  return `Based on Lidet's portfolio: ${context.slice(0, 700)}${context.length > 700 ? "..." : ""}`;
}

export function analyzeJobDescription(jobDescription: string, profile = "") {
  const lowerDescription = jobDescription.toLowerCase();
  const lowerProfile = profile.toLowerCase();
  const requestedKeywords = technicalKeywords.filter((keyword) => lowerDescription.includes(keyword));
  const matchedKeywords = lowerProfile
    ? requestedKeywords.filter((keyword) => lowerProfile.includes(keyword))
    : [];
  const skillGaps = requestedKeywords.filter((keyword) => !matchedKeywords.includes(keyword)).slice(0, 8);
  const matchScore = lowerProfile && requestedKeywords.length > 0
    ? Math.min(95, Math.round((matchedKeywords.length / requestedKeywords.length) * 100))
    : 0;

  return {
    matchScore,
    matchedKeywords,
    skillGaps,
    pitch: lowerProfile
      ? `Matched ${matchedKeywords.length} requested technical keyword${matchedKeywords.length === 1 ? "" : "s"} against the saved portfolio knowledge base.`
      : "The portfolio knowledge base has no saved profile content yet, so this comparison cannot score candidate experience.",
  };
}
