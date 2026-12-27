import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts, so that the tests run in plain Node.
export default defineConfig({ test: { include: ["tests/*.test.ts"] } });
