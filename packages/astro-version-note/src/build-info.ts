/**
 * Reads what is being built: the commit, when, and a link to it. Server only, for use in frontmatter or
 * `astro.config`. Hosts put the commit in environment variables; anywhere else it is read from git.
 */
import { execFileSync } from "node:child_process";

type Env = Record<string, string | undefined>;

export interface BuildInfo {
  /** Short commit hash, or the `fallback` when no commit was found. */
  version: string;
  /** Build time. `SOURCE_DATE_EPOCH` when set, otherwise when this was first read in this process. */
  built: string;
  /** Full commit hash. */
  commit?: string | undefined;
  /** Link to the commit, when the repository is on a host whose URLs are known. */
  versionUrl?: string | undefined;
}

export interface BuildInfoOptions {
  /** Shown as the version when there is no commit to read. @default "dev" */
  fallback?: string;
  /** Length of the short hash. @default 7 */
  length?: number;
  /** Environment to read. @default process.env */
  env?: Env;
  /** Directory to run git in. @default process.cwd() */
  cwd?: string;
}

/** Commit variables, by host: GitHub Actions, GitLab CI, Vercel, Netlify, Cloudflare Pages and Workers, Azure Pipelines. */
const COMMIT_VARIABLES = [
  "GITHUB_SHA",
  "CI_COMMIT_SHA",
  "VERCEL_GIT_COMMIT_SHA",
  "COMMIT_REF",
  "CF_PAGES_COMMIT_SHA",
  "WORKERS_CI_COMMIT_SHA",
  "BUILD_SOURCEVERSION",
];

/** Path between the repository and the hash, for hosts that can be told from the repository URL alone. */
const COMMIT_PATHS: Record<string, string> = {
  "github.com": "/commit/",
  "gitlab.com": "/-/commit/",
  "bitbucket.org": "/commits/",
};

const VERCEL_HOSTS: Record<string, string> = {
  github: "github.com",
  gitlab: "gitlab.com",
  bitbucket: "bitbucket.org",
};

const COMMIT = /^[\da-f]{7,64}$/i;

const processStart = new Date();

function git(args: string[], cwd: string): string | undefined {
  try {
    return (
      execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || undefined
    );
  } catch {
    return undefined;
  }
}

/** Turns a clone URL, HTTPS or SSH, into a commit link. Any credentials in the URL are dropped. */
function commitUrl(remote: string, commit: string): string | undefined {
  const scp = /^[\w.-]+@([\w.-]+):(?!\/)(.+)$/.exec(remote);
  let url: URL;
  try {
    url = new URL(scp ? `https://${scp[1]}/${scp[2]}` : remote);
  } catch {
    return undefined;
  }
  const path = COMMIT_PATHS[url.hostname];
  if (!path) return undefined;
  const repository = url.pathname.replace(/\/$/, "").replace(/\.git$/, "");
  return `https://${url.hostname}${repository}${path}${commit}`;
}

function findUrl(env: Env, commit: string, cwd: string): string | undefined {
  // These two name their own server, so self-hosted instances work as well.
  if (env["GITHUB_SERVER_URL"] && env["GITHUB_REPOSITORY"]) {
    return `${env["GITHUB_SERVER_URL"]}/${env["GITHUB_REPOSITORY"]}/commit/${commit}`;
  }
  if (env["CI_PROJECT_URL"]) return `${env["CI_PROJECT_URL"]}/-/commit/${commit}`;

  const vercelHost = VERCEL_HOSTS[env["VERCEL_GIT_PROVIDER"] ?? ""];
  if (vercelHost && env["VERCEL_GIT_REPO_OWNER"] && env["VERCEL_GIT_REPO_SLUG"]) {
    return commitUrl(`https://${vercelHost}/${env["VERCEL_GIT_REPO_OWNER"]}/${env["VERCEL_GIT_REPO_SLUG"]}`, commit);
  }
  const remote = env["REPOSITORY_URL"] ?? env["BUILD_REPOSITORY_URI"] ?? git(["remote", "get-url", "origin"], cwd);
  return remote ? commitUrl(remote, commit) : undefined;
}

function buildTime(env: Env): string {
  const epoch = env["SOURCE_DATE_EPOCH"];
  return (epoch && /^\d{1,11}$/.test(epoch) ? new Date(Number(epoch) * 1000) : processStart).toISOString();
}

function read({ fallback = "dev", length = 7, env = process.env, cwd = process.cwd() }: BuildInfoOptions): BuildInfo {
  const built = buildTime(env);
  const fromHost = COMMIT_VARIABLES.map((name) => env[name]).find((value) => value && COMMIT.test(value));
  const commit = fromHost ?? git(["rev-parse", "HEAD"], cwd);
  if (!commit) return { version: fallback, built };
  return { version: commit.slice(0, length), built, commit, versionUrl: findUrl(env, commit, cwd) };
}

let cached: BuildInfo | undefined;

/**
 * The commit being built, the build time, and a link to the commit. Spread it into `versionNoteHTML`.
 *
 * Without options the result is read once per process, so every page of a build shows the same thing.
 *
 * @example
 * ```astro
 * ---
 * import { versionNoteHTML } from "@sjohansson/astro-version-note";
 * import { getBuildInfo } from "@sjohansson/astro-version-note/build-info";
 * ---
 * <version-note id="site-version" set:html={versionNoteHTML(getBuildInfo())} />
 * ```
 */
export function getBuildInfo(options?: BuildInfoOptions): BuildInfo {
  if (options) return read(options);
  cached ??= read({});
  return { ...cached };
}
