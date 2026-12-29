import { createCanvas, GlobalFonts, type SKRSContext2D } from "@napi-rs/canvas";
import { drawCat } from "../src/cat/draw";
import { POSES } from "../src/cat/poses";
import { solve, type Pose } from "../src/cat/rig";
import { restingTail } from "../src/cat/tail";
import { initialState } from "../src/game/sim";
import { drawBackground, drawFloor } from "../src/render/apartment";
import type { View } from "../src/render/scenery";

const FONT = "node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-700-italic.woff2";
const ROOMS = [{ name: "living room", from: 0 }];

/** `tall` metres fit in the height of the picture, with `depth` of them below the floor. */
function look(width: number, pixels: number, tall: number, depth: number, left: number): View {
  const scale = pixels / tall;
  return {
    scale, width, pixels, left, right: left + width / scale,
    px: (x) => (x - left) * scale,
    py: (y) => pixels - (y + depth) * scale,
  };
}

function glow(ctx: SKRSContext2D, x: number, y: number, radius: number): void {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, "#fff");
  light.addColorStop(0.14, "#ff5a68");
  light.addColorStop(0.24, "rgba(255, 43, 61, 0.75)");
  light.addColorStop(1, "rgba(255, 43, 61, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** The game draws on a browser canvas; this one has the same methods. */
const asBrowser = (ctx: SKRSContext2D) => ctx as unknown as CanvasRenderingContext2D;

function cat(ctx: SKRSContext2D, pose: Pose, view: View, x: number, y: number): void {
  const skeleton = solve(pose);
  drawCat(asBrowser(ctx), skeleton, restingTail(skeleton, pose.tailCurl), pose.earsBack, view.px(x), view.py(y), view.scale);
}

/** What people see when the link is shared: 1200 by 630, the shape every service accepts. */
export function linkPreview(): Buffer {
  if (!GlobalFonts.registerFromPath(FONT, "Chakra Petch")) throw new Error(`Cannot read ${FONT}`);
  const canvas = createCanvas(1200, 630);
  const ctx = canvas.getContext("2d");
  const view = look(1200, 630, 5, 0.95, 5.2);
  drawBackground(asBrowser(ctx), view, ROOMS);
  drawFloor(asBrowser(ctx), view);
  // Much closer than in the game, or it would be a speck in a chat.
  const close = look(1200, 630, 1.25, 0.24, 0);
  cat(ctx, POSES.air({ ...initialState(), phase: "air", vx: 9, vy: 2.5, y: 1 }), close, 1.36, 0.02);
  glow(ctx, 1080, 470, 110);

  const say = (text: string, size: number, y: number) => {
    ctx.font = `italic 700 ${size}px "Chakra Petch"`;
    ctx.fillStyle = "#11131c";
    ctx.fillText(text, 60, y + size / 20);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, 60, y);
  };
  say("CATOUR", 170, 180);
  say("One cat. One red dot. 3 a.m.", 44, 250);
  return canvas.toBuffer("image/png");
}

/** The cat waiting for the dot. Everything important is in the middle, since phones cut the corners off. */
export function icon(size: number): Buffer {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#6f82cc";
  ctx.fillRect(0, 0, size, size);
  const view = look(size, size, 0.94, 0.2, 0.02);
  ctx.fillStyle = "#0e1226";
  ctx.fillRect(0, view.py(0), size, size);
  cat(ctx, POSES.finished({ ...initialState(), phase: "finished" }), view, 0.44, 0);
  glow(ctx, view.px(0.79), view.py(0.09), size * 0.16);
  return canvas.toBuffer("image/png");
}

export const PICTURES: Record<string, () => Buffer> = {
  "link-preview.png": linkPreview,
  ...Object.fromEntries([96, 180, 192, 512].map((size) => [`icon-${size}.png`, () => icon(size)])),
};
