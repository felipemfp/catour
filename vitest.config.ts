import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts, so that the tests run in plain Node.
export default defineConfig({
  test: {
    include: ["tests/*.test.ts"],
    // Many tests simulate whole runs. On a busy computer that takes much longer, but gives the same result.
    testTimeout: 60_000,
  },
});
