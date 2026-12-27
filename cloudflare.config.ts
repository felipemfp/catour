import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "catour",
    compatibilityDate: "2026-12-01",
    domains: ["catour.felipemfp.dev"],
    // Pull request previews get workers.dev addresses, which search engines are told to skip.
    workersDev: false,
    previewUrls: true,
  },
});
