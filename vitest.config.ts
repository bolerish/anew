import stylex from "@stylexjs/unplugin";
import { defineConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";

import { resolve } from "node:path";

export default defineConfig({
  plugins: [
    WxtVitest({ configFile: false }),
    {
      ...stylex.vite({
        // Match the published UI style keys and cascade layers when composing xstyle.
        dev: false,
        useCSSLayers: true,
        aliases: { "~shared/*": [resolve("entrypoints/shared/*")] },
        unstable_moduleResolution: { type: "commonJS", rootDir: process.cwd() },
      }),
      // Unit tests compile StyleX but do not need its development CSS polling.
      configureServer: undefined,
    },
  ],
  resolve: {
    alias: { "~": resolve("."), "~shared": resolve("entrypoints/shared"), "~newtab": resolve("entrypoints/newtab") },
  },
  optimizeDeps: { exclude: ["@bolerish/tokens"] },
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "jsdom",
    include: ["entrypoints/**/*.test.{ts,tsx}"],
    setupFiles: ["./tests/setup.ts"],
    restoreMocks: true,
    // Reuse one module cache and a few workers across test files: a fraction of the CPU of the
    // default forks pool. Agents often run this suite from several worktrees at once, so keep each
    // run to half the machine, and recycle a worker before its VM contexts pile up.
    pool: "vmThreads",
    maxWorkers: "50%",
    vmMemoryLimit: "512MB",
    // Several suites at once can stretch a healthy test past the 5s default, and each false
    // timeout costs a full rerun.
    testTimeout: 20_000,
  },
});
