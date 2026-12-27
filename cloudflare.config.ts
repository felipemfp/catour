import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => ({
  worker: {
    name: "catour",
    entrypoint,
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["catour.felipemfp.dev"],
    // Pull request previews get workers.dev addresses, which search engines are told to skip.
    workersDev: false,
    previewUrls: true,
    assets: { runWorkerFirst: ["/api/*"] },
    // Task 22 connects the real databases. Until then deployed builds have none, so that no
    // deploy creates one by itself, and the game says the leaderboard is unavailable.
    env: mode === "production" ? {} : { DB: bindings.d1({ id: "00000000-0000-4000-8000-000000000000", name: "catour-local" }) },
  },
}));
