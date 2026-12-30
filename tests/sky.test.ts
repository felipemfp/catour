import { type Canvas, createCanvas } from "@napi-rs/canvas";
import { afterEach, expect, it, vi } from "vitest";
import { CHOICES } from "../src/levels";
import type { Scenery, View } from "../src/render/scenery";
import { onTheStreet } from "../src/render/street";

afterEach(() => vi.unstubAllGlobals());

const OUTDOORS: { name: string; scenery: Scenery }[] = [...CHOICES.filter((c) => c.name === "Apartment" || c.name === "Rooftops"), { name: "Street", scenery: onTheStreet }];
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
  const kept: { canvas: Canvas; events: EventTarget }[] = [];
  vi.stubGlobal("OffscreenCanvas", function (width: number, height: number) {
    const { canvas } = canvasOf(width, height);
    const events = new EventTarget();
    kept.push({ canvas, events });
    return Object.assign(canvas, { addEventListener: events.addEventListener.bind(events) });
  });
  /** As when the graphics driver restarts: what was drawn is gone, and the size is still the same. */
  const loseGraphics = () => {
    for (const { canvas, events } of kept) {
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      events.dispatchEvent(new Event("contextlost"));
    }
  };
  return { count, canvasOf, loseGraphics };
}
const draw = (scenery: Scenery, ctx: unknown, view: View) => scenery.background(ctx as CanvasRenderingContext2D, view);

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

it.each(OUTDOORS)("$name: the sky is there again after the browser lost what was drawn", ({ scenery }) => {
  const { canvasOf, loseGraphics } = browser();
  const { ctx } = canvasOf(600, 310);
  const picture = () => {
    draw(scenery, ctx, viewOf(600, 310));
    return Buffer.from(ctx.getImageData(0, 0, 600, 310).data);
  };
  const before = picture();
  loseGraphics();
  expect(picture().equals(before)).toBe(true);
});

it.each(OUTDOORS)("$name: the sky is blue, and lighter towards the horizon", ({ scenery }) => {
  const { ctx } = browser().canvasOf(400, 320);
  const skies: [number, number, number][] = [];
  const paint = ctx.drawImage.bind(ctx);
  // Right after the sky was drawn, before anything stands in front of it. On the street it ends behind the wall.
  ctx.drawImage = ((...args: Parameters<typeof paint>) => {
    paint(...args);
    if (!skies.length) for (const y of [0, 75, 145]) skies.push([...ctx.getImageData(5, y, 1, 1).data].slice(0, 3) as [number, number, number]);
  }) as typeof paint;
  draw(scenery, ctx, viewOf(400, 320));
  expect(skies).toHaveLength(3);
  skies.forEach(([red, green, blue], i) => {
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
    if (i) expect(red + green + blue).toBeGreaterThan(skies[i - 1]!.reduce((a, b) => a + b) + 30);
  });
});
