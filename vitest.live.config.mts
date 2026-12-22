import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Отдельный набор: ходит в настоящую модель и тратит деньги, поэтому не входит в npm test.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    include: ["tests/live/*.test.ts"],
    testTimeout: 180_000,
  },
});
