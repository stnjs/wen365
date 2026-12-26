import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll } from "vitest";

export interface GitRepo {
  dir: string;
  git: (...args: string[]) => string;
  write: (path: string, content: string) => void;
  commit: (message: string) => void;
  remove: () => void;
  /** Commits `files` on main and fast-forwards the feature branch. Use before the branch has its own commits. */
  baseline: (files: Record<string, string>) => void;
}

// Identity via env and hooks/signing via -c, so the fixture never touches any git config file.
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "Fixture",
  GIT_AUTHOR_EMAIL: "fixture@example.invalid",
  GIT_COMMITTER_NAME: "Fixture",
  GIT_COMMITTER_EMAIL: "fixture@example.invalid",
};

const gitIn =
  (dir: string) =>
  (...args: string[]) =>
    execFileSync("git", ["-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args], {
      cwd: dir,
      env: GIT_ENV,
      encoding: "utf8",
    }).trimEnd();

// A git launch takes about 10 ms on an idle machine and a few hundred under heavy
// load, and every launch counts against Vitest's test and hook timeouts. So the
// starting repo is built once per test file and copied for each case.
const templates = new Map<string, string>();
// Registered while a test file imports this module, so each file removes its own templates.
afterAll(() => {
  for (const dir of templates.values()) rmSync(dir, { recursive: true, force: true });
  templates.clear();
});

const templateFor = (branch: string) => {
  const existing = templates.get(branch);
  if (existing !== undefined) return existing;

  const dir = mkdtempSync(join(tmpdir(), "wen-agent-workflow-template-"));
  const git = gitIn(dir);
  git("init", "--quiet", "--initial-branch=main");
  writeFileSync(join(dir, "README.md"), "# fixture\n");
  git("add", "--all");
  git("commit", "--quiet", "-m", "chore: init");
  git("checkout", "--quiet", "-b", branch);
  templates.set(branch, dir);
  return dir;
};

/** A throwaway repo with one commit on `main`, checked out on a feature branch. No remote. */
export const makeGitRepo = (branch = "feat/example"): GitRepo => {
  const dir = mkdtempSync(join(tmpdir(), "wen-agent-workflow-"));
  cpSync(templateFor(branch), dir, { recursive: true });
  const git = gitIn(dir);
  const write = (path: string, content: string) => {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  };
  const commit = (message: string) => {
    git("add", "--all");
    git("commit", "--quiet", "-m", message);
  };

  const baseline = (files: Record<string, string>) => {
    for (const [path, content] of Object.entries(files)) write(path, content);
    commit("chore: baseline");
    // Moves main only while it still sits on the baseline's parent, so a branch
    // that already has its own commits fails here instead of leaking them onto main.
    git("update-ref", "refs/heads/main", "HEAD", "HEAD^");
  };

  return {
    dir,
    git,
    write,
    commit,
    baseline,
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
};
