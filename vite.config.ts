import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { pictures } from "./art/plugin.ts";

export default defineConfig({ plugins: [pictures(), cloudflare()] });
