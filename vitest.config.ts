import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "server-only": path.resolve(__dirname, "./src/test/server-only.ts"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
    // PGlite applies a full schema per test. The 5s default fails on a busy machine, not on a bug.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    exclude: ["node_modules/**", ".next/**", "tests/e2e/**"],
  },
});
