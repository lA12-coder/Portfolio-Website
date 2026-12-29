import { describe, expect, it } from "vitest";
import {
  analyzeJobDescription,
  blogPostValues,
  fallbackRagAnswer,
  normalizeMatchScore,
  slugify,
} from "./portfolioLogic";

const baseBlogPost = {
  title: "Building Secure React Apps",
  slug: "Building Secure React Apps!",
  excerpt: "A practical note about building safer React applications.",
  content: "Long enough blog content for a useful technical article.",
  coverImageUrl: "",
  tags: ["React", "Security"],
  isPublished: 1,
  publishedAt: "2026-06-07T12:00:00.000Z",
  order: 2,
};

describe("portfolio logic", () => {
  it("normalizes slugs for URLs", () => {
    expect(slugify("  React + Django: A Secure API!  ")).toBe("react-django-a-secure-api");
  });

  it("normalizes blog post values for persistence", () => {
    const values = blogPostValues(baseBlogPost);

    expect(values).toMatchObject({
      title: baseBlogPost.title,
      slug: "building-secure-react-apps",
      coverImageUrl: null,
      tags: JSON.stringify(["React", "Security"]),
      isPublished: 1,
      order: 2,
    });
    expect(values.publishedAt).toBeInstanceOf(Date);
  });

  it("rejects invalid blog published dates", () => {
    expect(() => blogPostValues({ ...baseBlogPost, publishedAt: "not-a-date" })).toThrow("Published date is invalid.");
  });

  it("returns contact fallback answers from visitor wording", () => {
    const answer = fallbackRagAnswer("How can I email you?", "unused context");

    expect(answer).toContain("lidetadmassu217@outlook.com");
    expect(answer).toContain("+251-931460438");
  });

  it("scores job descriptions against the saved profile", () => {
    const result = analyzeJobDescription(
      "We need a junior React TypeScript Django REST API frontend backend engineer with AI experience.",
      "Experience with React, TypeScript, Django, REST API, frontend, backend, and AI systems."
    );

    expect(result.matchScore).toBeGreaterThanOrEqual(70);
    expect(result.matchedKeywords).toEqual(expect.arrayContaining(["react", "typescript", "django", "api", "ai"]));
    expect(result.pitch).toContain("saved portfolio knowledge base");
  });

  it("treats fractional Groq match scores as percentages", () => {
    expect(normalizeMatchScore(0.88, 50)).toBe(88);
    expect(normalizeMatchScore(88, 50)).toBe(88);
    expect(normalizeMatchScore("nope", 50)).toBe(50);
  });

  it("does not invent candidate matches when the knowledge base is empty", () => {
    const result = analyzeJobDescription("We need Kubernetes and GraphQL experience for a platform role.");

    expect(result.matchScore).toBe(0);
    expect(result.matchedKeywords).toEqual([]);
    expect(result.pitch).toContain("no saved profile content");
  });

  it("answers project questions from retrieved context only", () => {
    const answer = fallbackRagAnswer("What projects have you built?", "Portfolio project: Harbor dashboard for clinic operations.");

    expect(answer).toContain("Harbor dashboard");
    expect(answer).not.toContain("Beauty House");
  });

  it("answers skill questions from matching profile lines", () => {
    const answer = fallbackRagAnswer(
      "What are Lidet's strongest skills?",
      "LIDET ADMASSU - Software Engineer\nTechnical skills:\nReact, TypeScript, and PostgreSQL.\nEmail: hidden@example.com"
    );

    expect(answer).toContain("React");
    expect(answer).not.toContain("hidden@example.com");
  });
});
