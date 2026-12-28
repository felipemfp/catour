import { bindings, defineConfig } from "cf/config";
import { databaseFor } from "./databases.ts";
import * as entrypoint from "./src/worker/index.ts" with { type: "cf-worker" };

declare const process: { env: Record<string, string | undefined> };

export default defineConfig(({ mode, isPreview }) => ({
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
    env: { DB: bindings.d1(databaseFor({ mode, isPreview, branch: process.env.WORKERS_CI_BRANCH })) },
  },
}));
