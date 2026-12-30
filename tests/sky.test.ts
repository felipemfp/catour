import { createCanvas } from "@napi-rs/canvas";
import { afterEach, expect, it, vi } from "vitest";
import { CHOICES } from "../src/levels";
import type { View } from "../src/render/scenery";

afterEach(() => vi.unstubAllGlobals());

const OUTDOORS = CHOICES.filter((c) => c.name === "Apartment" || c.name === "Rooftops");
const viewOf = (width: number, pixels: number, left = 30): View => {
  const scale = pixels / 6;
  return { left, right: left + width / scale, scale, width, pixels, px: (x) => (x - left) * scale, py: (y) => pixels - (y + 1) * scale };
};
/** Counts the gradients that are made as tall as the picture: painting one is the slowest part of a frame. */
function browser() {
  const count = { skies: 0 };
  const canvasOf = (width: number, height: number) => {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const make = ctx.createLinearGradient.bind(ctx);
    ctx.createLinearGradient = (x0, y0, x1, y1) => (count.skies++, make(x0, y0, x1, y1));
    return { canvas, ctx };
  };
  vi.stubGlobal("OffscreenCanvas", function (width: number, height: number) { return canvasOf(width, height).canvas; });
  return { count, canvasOf };
}
const draw = (scenery: (typeof CHOICES)[number]["scenery"], ctx: unknown, view: View) => scenery.background(ctx as CanvasRenderingContext2D, view);

it.each(OUTDOORS)("$name: the sky is painted once, and again only for another height of the screen", ({ scenery }) => {
  const { count, canvasOf } = browser();
  const { ctx } = canvasOf(1000, 420);
  for (let i = 0; i < 5; i++) draw(scenery, ctx, viewOf(1000, 420, 30 + i));
  expect(count.skies).toBeLessThanOrEqual(1);
  const before = count.skies;
  draw(scenery, ctx, viewOf(1000, 360));
  expect(count.skies).toBe(before + 1);
});

it.each(OUTDOORS)("$name: looks the same as with a sky that is painted every time, also after a resize", ({ scenery }) => {
  // One after the other on the same scenery, as when a window changes size. Without OffscreenCanvas it paints directly.
  for (const [width, pixels] of [[700, 300], [1001, 300], [1001, 451], [333, 300]] as const) {
    const picture = () => {
      const canvas = createCanvas(width, pixels);
      draw(scenery, canvas.getContext("2d"), viewOf(width, pixels));
      return canvas.getContext("2d").getImageData(0, 0, width, pixels).data;
    };
    vi.unstubAllGlobals();
    const direct = picture();
    browser();
    const kept = picture();
    let off = 0;
    direct.forEach((value, i) => (off = Math.max(off, Math.abs(value - kept[i]!))));
    expect(off, `${width} by ${pixels}`).toBeLessThanOrEqual(1);
  }
});
