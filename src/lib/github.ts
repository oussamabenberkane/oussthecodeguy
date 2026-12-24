import "server-only";

// Recent commits and open issues of a project's GitHub repository. Public
// repositories work as they are; private ones need GITHUB_TOKEN, a fine-grained
// token with read-only access to Contents, Issues and Pull requests.

export interface Commit {
  sha: string;
  message: string;
  author: string;
  at: string;
  url: string;
}
export interface Issue {
  number: number;
  title: string;
  url: string;
  pull: boolean;
}
export type RepoActivity = { ok: true; commits: Commit[]; issues: Issue[] } | { ok: false; error: string };

const token = () => process.env.GITHUB_TOKEN?.trim();

async function get(path: string): Promise<{ status: number; limited: boolean; data: unknown }> {
  const res = await fetch(`https://api.github.com/repos/${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "portfolio-admin",
      ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
    },
    signal: AbortSignal.timeout(6_000),
    // Ticking off tasks reloads the page: ask GitHub again every two minutes at most.
    next: { revalidate: 120 },
  });
  return {
    status: res.status,
    limited: res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0"),
    data: await res.json().catch(() => null),
  };
}

interface RawCommit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name?: string; date?: string } | null };
}
interface RawIssue {
  number: number;
  title: string;
  html_url: string;
  pull_request?: unknown;
}

/** `repo` is "owner/name", as parseRepo() returns it. Never throws. */
export async function repoActivity(repo: string, since?: string): Promise<RepoActivity> {
  try {
    const from = since ? `&since=${encodeURIComponent(since)}` : "";
    const [commits, issues] = await Promise.all([
      get(`${repo}/commits?per_page=${since ? 40 : 8}${from}`),
      get(`${repo}/issues?state=open&per_page=10`),
    ]);
    if (commits.limited) return { ok: false, error: "GitHub’s hourly limit is reached. It resets within the hour." };
    if (commits.status === 401) return { ok: false, error: "GitHub refused the token. Create a new one and update GITHUB_TOKEN." };
    if (commits.status === 404 || commits.status === 403) {
      return {
        ok: false,
        error: token()
          ? "GitHub can’t find this repository, or the token has no access to it."
          : "GitHub can’t find this repository. If it’s private, add GITHUB_TOKEN on the server.",
      };
    }
    // 409 is a repository without any commit yet.
    if (commits.status !== 200 && commits.status !== 409) return { ok: false, error: `GitHub answered ${commits.status}.` };
    const list = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
    return {
      ok: true,
      commits: list<RawCommit>(commits.data).map((c) => ({
        sha: c.sha,
        message: c.commit.message.split("\n")[0].slice(0, 200),
        author: c.commit.author?.name ?? "",
        at: c.commit.author?.date ?? "",
        url: c.html_url,
      })),
      issues: list<RawIssue>(issues.data).map((i) => ({
        number: i.number,
        title: i.title,
        url: i.html_url,
        pull: Boolean(i.pull_request),
      })),
    };
  } catch {
    return { ok: false, error: "Couldn’t reach GitHub." };
  }
}
