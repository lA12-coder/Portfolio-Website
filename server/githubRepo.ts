type GithubRepoRef = {
  owner: string;
  repo: string;
};

type VisibilityCache = {
  privateRepo: boolean;
  expiresAt: number;
};

const visibilityCache = new Map<string, VisibilityCache>();
const CACHE_MS = 60 * 60 * 1000;

export function parseGithubRepo(url: string | null | undefined): GithubRepoRef | null {
  if (!url || url === "#") return null;

  try {
    const parsed = new URL(url);
    if (!/^(www\.)?github\.com$/i.test(parsed.hostname)) return null;

    const [owner, repo] = parsed.pathname.split("/").filter(Boolean);
    if (!owner || !repo) return null;

    return {
      owner,
      repo: repo.replace(/\.git$/i, ""),
    };
  } catch {
    return null;
  }
}

function githubHeaders() {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "lidet-portfolio",
  };
  const token = process.env.GITHUB_TOKEN?.trim() || process.env.GH_TOKEN?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function isGithubRepoPrivate(url: string | null | undefined) {
  const parsed = parseGithubRepo(url);
  if (!parsed) return false;

  const key = `${parsed.owner}/${parsed.repo}`.toLowerCase();
  const cached = visibilityCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.privateRepo;

  try {
    const response = await fetch(`https://api.github.com/repos/${parsed.owner}/${parsed.repo}`, {
      headers: githubHeaders(),
      signal: AbortSignal.timeout(1_500),
    });

    let privateRepo = false;
    if (response.status === 404) {
      // GitHub returns 404 for private repositories when the caller cannot see them.
      privateRepo = true;
    } else if (response.ok) {
      const payload = (await response.json()) as { private?: boolean };
      privateRepo = Boolean(payload.private);
    }

    visibilityCache.set(key, { privateRepo, expiresAt: Date.now() + CACHE_MS });
    return privateRepo;
  } catch (error) {
    const reason = error instanceof Error ? error.name : "request failed";
    console.warn(`[GitHub] Could not check repository visibility for ${key}: ${reason}`);
    visibilityCache.set(key, { privateRepo: false, expiresAt: Date.now() + 10 * 60 * 1000 });
    return false;
  }
}

export function peekGithubRepoPrivate(url: string | null | undefined) {
  const parsed = parseGithubRepo(url);
  if (!parsed) return false;

  const key = `${parsed.owner}/${parsed.repo}`.toLowerCase();
  const cached = visibilityCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.privateRepo;

  void isGithubRepoPrivate(url);
  return false;
}

export async function withGithubVisibility<T extends { githubUrl: string | null }>(projects: T[]) {
  return Promise.all(
    projects.map(async (project) => ({
      ...project,
      githubPrivate: await isGithubRepoPrivate(project.githubUrl),
    })),
  );
}

export function clearGithubVisibilityCache() {
  visibilityCache.clear();
}
