// @ts-check
import { execFileSync } from "node:child_process";

/**
 * Runs git and returns stdout without the trailing newline. Throws on a
 * non-zero exit.
 *
 * @param {string[]} args
 * @param {string} cwd
 */
export function git(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}

/** @param {string} output */
export function lines(output) {
  return output === "" ? [] : output.split("\n");
}

/**
 * The ref the branch is compared against: `preferred` when given, otherwise
 * origin/main, falling back to main for clones without a fetched remote.
 *
 * @param {string} cwd
 * @param {string} [preferred]
 */
export function resolveBase(cwd, preferred) {
  const candidates = preferred ? [preferred] : ["origin/main", "main"];
  for (const ref of candidates) {
    try {
      git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`], cwd);
      return ref;
    } catch {
      // try the next candidate
    }
  }
  throw new Error(
    `Base ref not found (tried ${candidates.join(", ")}). Run \`git fetch origin\` or pass --base <ref>.`,
  );
}

/**
 * @typedef {{ root: string, baseRef: string, mergeBase: string }} Branch
 */

/**
 * Where the branch checked out in `cwd` stands: the repo root, the base ref
 * (see {@link resolveBase}) and the commit where the branch left it. Resolve it
 * once and pass it on, so a script that runs several reads launches git fewer
 * times.
 *
 * @param {string} cwd
 * @param {string} [base]
 * @returns {Branch}
 */
export function readBranch(cwd, base) {
  const root = repoRoot(cwd);
  const baseRef = resolveBase(root, base);
  return { root, baseRef, mergeBase: git(["merge-base", baseRef, "HEAD"], root) };
}

/**
 * Top-level directory of the repository containing `cwd`.
 *
 * @param {string} cwd
 */
export function repoRoot(cwd) {
  try {
    return git(["rev-parse", "--show-toplevel"], cwd);
  } catch {
    throw new Error(`Not inside a git repository: ${cwd}`);
  }
}

/**
 * Splits output of a git command run with `-z`.
 *
 * @param {string} output
 */
export function nulFields(output) {
  return output.split("\0").filter(field => field !== "");
}
