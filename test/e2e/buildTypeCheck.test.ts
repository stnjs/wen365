import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Bug: in a folder with a space in its name, the build's type check could not
// read tsconfig.json (TS5083), so every build there failed.

const REPO = fileURLToPath(new URL("../..", import.meta.url));

let project: string;
beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "wen365 build "));
  symlinkSync(join(REPO, "node_modules"), join(project, "node_modules"));
  copyFileSync(join(REPO, "tsconfig.json"), join(project, "tsconfig.json"));
  // Vitest's environment makes Nuxt skip the type check unless test is false, and
  // Nuxt's default build folder sits in the node_modules shared with the repo.
  writeFileSync(
    join(project, "nuxt.config.ts"),
    `export default defineNuxtConfig({
      compatibilityDate: "2025-11-10",
      ssr: false,
      test: false,
      telemetry: false,
      buildDir: ".nuxt",
      typescript: { typeCheck: true },
    });`,
  );
  mkdirSync(join(project, "app"));
});
afterEach(() => {
  rmSync(project, { recursive: true, force: true });
});

describe("nuxt build in a folder with a space in its name", () => {
  it("reports only the app's own type error", { timeout: 60_000 }, () => {
    writeFileSync(
      join(project, "app/app.vue"),
      `<script setup lang="ts">
const total: number = "1";
</script>

<template>
  <p>{{ total }}</p>
</template>
`,
    );

    const build = spawnSync(process.execPath, ["node_modules/nuxt/bin/nuxt.mjs", "build"], {
      cwd: project,
      encoding: "utf8",
    });

    const typeErrors = `${build.stdout}${build.stderr}`.match(/.*error TS\d+/g);
    expect(typeErrors).toEqual(["app/app.vue(2,7): error TS2322"]);
  });
});
