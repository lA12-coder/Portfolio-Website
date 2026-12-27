import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearGithubVisibilityCache,
  isGithubRepoPrivate,
  parseGithubRepo,
  withGithubVisibility,
} from "./githubRepo";

describe("GitHub repository visibility", () => {
  afterEach(() => {
    clearGithubVisibilityCache();
    vi.unstubAllGlobals();
  });

  it("parses owner and repository names from GitHub URLs", () => {
    expect(parseGithubRepo("https://github.com/lA12-coder/Portfolio-Website")).toEqual({
      owner: "lA12-coder",
      repo: "Portfolio-Website",
    });
    expect(parseGithubRepo("https://github.com/lA12-coder/Chat-App.git")).toEqual({
      owner: "lA12-coder",
      repo: "Chat-App",
    });
    expect(parseGithubRepo("https://example.com/lA12-coder/Chat-App")).toBeNull();
  });

  it("treats a public GitHub repository as public", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ private: false }), { status: 200 })),
    );

    await expect(isGithubRepoPrivate("https://github.com/lA12-coder/Portfolio-Website")).resolves.toBe(false);
  });

  it("treats a hidden or private GitHub repository as private", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Not Found", { status: 404 })),
    );

    await expect(isGithubRepoPrivate("https://github.com/lA12-coder/secret-client-work")).resolves.toBe(true);
  });

  it("adds a githubPrivate flag to each project", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("secret-client-work")) {
          return new Response("Not Found", { status: 404 });
        }
        return new Response(JSON.stringify({ private: false }), { status: 200 });
      }),
    );

    const projects = await withGithubVisibility([
      { id: 1, githubUrl: "https://github.com/lA12-coder/Portfolio-Website" },
      { id: 2, githubUrl: "https://github.com/lA12-coder/secret-client-work" },
      { id: 3, githubUrl: null },
    ]);

    expect(projects.map((project) => project.githubPrivate)).toEqual([false, true, false]);
  });
});
