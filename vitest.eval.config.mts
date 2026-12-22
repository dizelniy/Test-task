import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Отдельный набор: обращается к настоящей модели и тратит дневной лимит запросов, поэтому не входит в npm test.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["evals/*.eval.ts"],
    testTimeout: 180_000,
    maxConcurrency: 4,
  },
});
