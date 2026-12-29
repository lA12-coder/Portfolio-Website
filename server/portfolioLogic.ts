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
    return "You can reach Lidet at lidetadmassu217@outlook.com or +251-931460438. He is based in Addis Ababa, Ethiopia.";
  }

  if (!context.trim()) {
    return "The portfolio knowledge base has no saved content yet, so I can only answer from the published site once that content is added.";
  }

  const stopWords = new Set(["the", "and", "for", "with", "about", "tell", "what", "are", "you", "your", "from", "that", "this", "have", "lidet", "lidets", "please", "which", "use", "uses"]);
  const terms = normalized.split(/[^a-z0-9+#.]+/i).filter((term) => term.length > 2 && !stopWords.has(term));
  const lines = context
    .split(/\n+/)
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter((line) => line && !/^-+$/.test(line) && !/^lidet admassu\b/i.test(line) && !/^email:/i.test(line) && !/^phone:/i.test(line));
  const ranked = lines
    .map((line, index) => ({
      index,
      line,
      score: terms.reduce((sum, term) => sum + (line.toLowerCase().includes(term) ? 1 : 0), 0),
    }))
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 5);

  const selected = new Set<number>();
  for (const item of ranked) {
    selected.add(item.index);
    if (item.line.endsWith(":") || item.line.length < 40) {
      if (lines[item.index + 1]) selected.add(item.index + 1);
      if (lines[item.index + 2]) selected.add(item.index + 2);
    }
  }

  const answerLines = Array.from(selected).sort((left, right) => left - right).map((index) => lines[index]);

  if (answerLines.length > 0) {
    return answerLines.join(" ");
  }

  return context.slice(0, 500) + (context.length > 500 ? "..." : "");
}

export function normalizeMatchScore(value: unknown, fallback = 0) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  const scaled = numeric > 0 && numeric <= 1 ? numeric * 100 : numeric;
  return Math.max(0, Math.min(100, Math.round(scaled)));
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
