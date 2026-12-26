// @ts-check
import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import process from "node:process";
import { printJson, readFlag, runCli } from "./lib/cli.mjs";
import { git, lines, nulFields, readBranch } from "./lib/git.mjs";
import { listMarkdown } from "./lib/markdown.mjs";
import { isCheckedByHand, parsePattern } from "./lib/pattern.mjs";
import { NoContractError, planOf } from "./plan.mjs";

/**
 * @typedef {{
 *   base: string,
 *   mergeBase: string,
 *   diffCommand: string,
 *   commits: Array<{ sha: string, subject: string }>,
 *   changedFiles: string[],
 *   agentsFiles: string[],
 *   adrs: string[],
 *   patterns: string[],
 *   contract: string | null,
 *   selfCheck: string | null,
 * }} ReviewContext
 */

/**
 * Everything a reviewer needs for the branch, as repo-relative paths: the
 * diff range, commits, changed files, the AGENTS.md files that apply to them,
 * ADRs, patterns to check, and the plan's contract and self-check.
 *
 * @param {{ cwd?: string, base?: string }} [options]
 * @returns {ReviewContext}
 */
export function buildReviewContext({ cwd = process.cwd(), base } = {}) {
  const branch = readBranch(cwd, base);
  const { root, baseRef, mergeBase } = branch;
  const range = `${mergeBase}..HEAD`;
  const commits = lines(git(["log", "--no-merges", "--format=%h%x09%s", range], root)).map(line => {
    const [sha = "", ...subject] = line.split("\t");
    return { sha, subject: subject.join("\t") };
  });
  const changedFiles = nulFields(git(["diff", "--name-only", "-z", range], root));
  return {
    base: baseRef,
    mergeBase,
    diffCommand: `git diff ${range}`,
    commits,
    changedFiles,
    agentsFiles: agentsFilesFor(root, changedFiles),
    adrs: listMarkdown(root, "docs/adr").filter(path => !path.endsWith("/0000-template.md")),
    patterns: patternsToCheck(root),
    ...planPaths(branch),
  };
}

/**
 * The root AGENTS.md plus the AGENTS.md of every directory above a changed file.
 *
 * @param {string} root
 * @param {string[]} files
 */
function agentsFilesFor(root, files) {
  /** @type {Set<string>} */
  const found = new Set();
  for (const file of files) {
    for (let dir = posix.dirname(file); dir !== "."; dir = posix.dirname(dir)) {
      if (existsSync(join(root, dir, "AGENTS.md"))) found.add(`${dir}/AGENTS.md`);
    }
  }
  const nested = [...found].sort();
  return existsSync(join(root, "AGENTS.md")) ? ["AGENTS.md", ...nested] : nested;
}

/**
 * Patterns reviewers check by hand: `watching`, and `promoted` ones whose
 * rule lives in prose (a Markdown file). Lint-promoted and rejected patterns
 * are enforced or dropped already.
 *
 * @param {string} root
 */
function patternsToCheck(root) {
  return listMarkdown(root, "docs/patterns").filter(path =>
    isCheckedByHand(parsePattern(readFileSync(join(root, path), "utf8"))),
  );
}

/**
 * @param {import("./lib/git.mjs").Branch} branch
 * @returns {{ contract: string | null, selfCheck: string | null }}
 */
function planPaths(branch) {
  const { root } = branch;
  try {
    const plan = planOf(branch);
    const selfCheck = `${plan.folder}/self-check.md`;
    return {
      contract: plan.contractPath,
      selfCheck: existsSync(join(root, selfCheck)) ? selfCheck : null,
    };
  } catch (error) {
    if (error instanceof NoContractError) {
      return { contract: null, selfCheck: null };
    }
    throw error;
  }
}

/**
 * @param {string[]} args
 * @returns {number} exit code
 */
function main(args) {
  printJson(buildReviewContext({ base: readFlag(args, "base") }));
  return 0;
}

runCli(import.meta.url, main);
