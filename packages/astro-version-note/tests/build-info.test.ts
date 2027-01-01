// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getBuildInfo } from "../src/build-info";

const SHA = "f61f9f0c2b7d4a8e9f00112233445566778899aa";

let empty: string;
let repo: string;

beforeAll(() => {
  empty = mkdtempSync(join(tmpdir(), "version-note-"));
  repo = join(empty, "repo");
  const git = (...args: string[]) => execFileSync("git", args, { cwd: empty, stdio: "ignore" });
  git("init", "repo");
  git("-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "--allow-empty", "-m", "x");
  git("-C", repo, "remote", "add", "origin", "git@github.com:owner/site.git");
});

afterAll(() => {
  rmSync(empty, { recursive: true, force: true });
});

const url = (env: Record<string, string>) => getBuildInfo({ env, cwd: empty }).versionUrl;

describe("getBuildInfo commit", () => {
  it.each([
    "GITHUB_SHA",
    "CI_COMMIT_SHA",
    "VERCEL_GIT_COMMIT_SHA",
    "COMMIT_REF",
    "CF_PAGES_COMMIT_SHA",
    "WORKERS_CI_COMMIT_SHA",
    "BUILD_SOURCEVERSION",
  ])("reads %s", (name) => {
    const info = getBuildInfo({ env: { [name]: SHA }, cwd: empty });
    expect(info.version).toBe("f61f9f0");
    expect(info.commit).toBe(SHA);
  });

  it("skips a variable that does not hold a commit", () => {
    const env = { COMMIT_REF: "main", BUILD_SOURCEVERSION: SHA };
    expect(getBuildInfo({ env, cwd: empty }).commit).toBe(SHA);
  });

  it("asks git when no variable is set", () => {
    const info = getBuildInfo({ env: {}, cwd: repo, length: 10 });
    expect(info.commit).toMatch(/^[\da-f]{40}$/);
    expect(info.version).toBe(info.commit?.slice(0, 10));
    expect(info.versionUrl).toBe(`https://github.com/owner/site/commit/${info.commit}`);
  });

  it("falls back outside a repository", () => {
    const missing = join(empty, "missing");
    expect(getBuildInfo({ env: {}, cwd: missing })).toEqual({ version: "dev", built: expect.any(String) });
    expect(getBuildInfo({ env: {}, cwd: missing, fallback: "local" }).version).toBe("local");
  });
});

describe("getBuildInfo link", () => {
  it("uses the server GitHub Actions and GitLab CI name", () => {
    const github = { GITHUB_SHA: SHA, GITHUB_SERVER_URL: "https://git.example.com", GITHUB_REPOSITORY: "o/r" };
    expect(url(github)).toBe(`https://git.example.com/o/r/commit/${SHA}`);
    const gitlab = { CI_COMMIT_SHA: SHA, CI_PROJECT_URL: "https://gl.example.com/group/r" };
    expect(url(gitlab)).toBe(`https://gl.example.com/group/r/-/commit/${SHA}`);
  });

  it("builds it from Vercel's repository variables", () => {
    const env = {
      VERCEL_GIT_COMMIT_SHA: SHA,
      VERCEL_GIT_PROVIDER: "gitlab",
      VERCEL_GIT_REPO_OWNER: "o",
      VERCEL_GIT_REPO_SLUG: "r",
    };
    expect(url(env)).toBe(`https://gitlab.com/o/r/-/commit/${SHA}`);
  });

  it.each([
    ["https://github.com/o/r", `https://github.com/o/r/commit/${SHA}`],
    ["https://user:secret@github.com/o/r.git", `https://github.com/o/r/commit/${SHA}`],
    ["ssh://git@bitbucket.org/o/r.git", `https://bitbucket.org/o/r/commits/${SHA}`],
    ["git@gitlab.com:group/sub/r.git", `https://gitlab.com/group/sub/r/-/commit/${SHA}`],
    ["https://git.example.com/o/r", undefined],
    ["C:\\repos\\site", undefined],
    ["../site", undefined],
  ])("turns %s into a commit link", (remote, expected) => {
    expect(url({ COMMIT_REF: SHA, REPOSITORY_URL: remote })).toBe(expected);
  });
});

describe("getBuildInfo build time", () => {
  it("honours SOURCE_DATE_EPOCH and ignores a malformed one", () => {
    const built = (epoch: string) =>
      getBuildInfo({ env: { GITHUB_SHA: SHA, SOURCE_DATE_EPOCH: epoch }, cwd: empty }).built;
    expect(built("1700000000")).toBe("2023-11-14T22:13:20.000Z");
    expect(Number.isNaN(Date.parse(built("soon")))).toBe(false);
  });

  it("is the same for every page", async () => {
    const first = getBuildInfo();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(getBuildInfo()).toEqual(first);
  });
});
