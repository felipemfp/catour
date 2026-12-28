import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig, type Plugin } from "vite";
import { PICTURES } from "./art/pictures.ts";

/** Draws the icons and the link preview when building, so that no image files are kept in the repository. */
const pictures = (): Plugin => ({
  name: "pictures",
  applyToEnvironment: (environment) => environment.name === "client",
  generateBundle() {
    for (const [fileName, draw] of Object.entries(PICTURES)) this.emitFile({ type: "asset", fileName, source: draw() });
  },
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const draw = PICTURES[(request.url ?? "").slice(1)];
      if (!draw) return next();
      response.setHeader("Content-Type", "image/png");
      response.end(draw());
    });
  },
});

export default defineConfig({ plugins: [pictures(), cloudflare()] });
