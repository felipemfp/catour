import { expect, it, vi } from "vitest";
import { initialState } from "../src/game/sim";
import { apartment } from "../src/levels/apartment";
import { drawBackground, drawSolid, type View } from "../src/render/apartment";
import { LaserDot } from "../src/render/dot";
import { Scene } from "../src/render/scene";

/** A stand-in canvas that remembers rectangles and circles, with one pixel per metre and y up. */
function fakeCanvas() {
  const rects: { x: number; top: number; w: number; h: number }[] = [];
  const circles: { x: number; radius: number }[] = [];
  const glows: number[] = [];
  const nothing = () => {};
  const ctx = {
    fillRect: (x: number, top: number, w: number, h: number) => rects.push({ x, top, w, h }),
    arc: (x: number, _y: number, radius: number) => circles.push({ x, radius }),
    createRadialGradient: (x: number) => (glows.push(x), { addColorStop: nothing }),
    beginPath: nothing, moveTo: nothing, lineTo: nothing, stroke: nothing, fill: nothing,
    strokeRect: nothing, roundRect: nothing, ellipse: nothing,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, circles, glows };
}
const view: View = { px: (x) => x, py: (y) => -y, left: 0, right: 500, scale: 1, width: 500, pixels: 10 };

it("draws every solid as exactly its collision box, with nothing sticking out", () => {
  for (const o of apartment.solids) {
    const { ctx, rects } = fakeCanvas();
    drawSolid(ctx, o, view);
    const name = `${(o as { look?: string }).look} at ${o.x}`;
    const left = Math.min(...rects.map((r) => r.x));
    const right = Math.max(...rects.map((r) => r.x + r.w));
    expect(left, name).toBeGreaterThanOrEqual(o.x - 1e-6);
    expect(right, name).toBeLessThanOrEqual(o.x + o.w + 1e-6);
    expect(Math.min(...rects.map((r) => r.top)), name).toBeGreaterThanOrEqual(-(o.y + o.h) - 1e-6);
    if (name.startsWith("plant")) continue; // a pot with leaves, not a block
    expect(rects[0], name).toEqual({ x: o.x, top: -(o.y + o.h), w: o.w, h: o.h });
  }
});

/** Draws the dot with a lead of 0.7 metres, then again just after it escaped. */
function escape(catches: number, reset = false) {
  const dot = new LaserDot();
  const at = (lead: number, caught: number) => ({ ...initialState(), x: 100, dot: { lead, catches: caught } });
  dot.draw(fakeCanvas().ctx, apartment, at(0.7, 0), 100, 0.016, view);
  if (reset) dot.reset();
  const after = fakeCanvas();
  dot.draw(after.ctx, apartment, at(12, catches), 100, 0.016, view);
  return after;
}

it("the dot darts away instead of jumping, and flashes only when it is caught", () => {
  const start = 100 + 0.25 + 0.7;
  const missed = escape(0);
  expect(missed.glows[0]).toBeLessThan(start + 2);
  expect(missed.circles).toEqual([]);
  expect(escape(1).circles[0]!.x).toBeCloseTo(start);
});

it("a restart does not make the dot dart or flash", () => {
  const { glows, circles } = escape(1, true);
  expect(glows[0]).toBeCloseTo(100 + 0.25 + 12);
  expect(circles).toEqual([]);
});

it("the glow grows smoothly as the dot comes onto the screen", () => {
  const sizes: number[] = [];
  for (let lead = 11; lead > 5; lead -= 0.03) {
    const { ctx, rects } = fakeCanvas();
    new LaserDot().draw(ctx, apartment, { ...initialState(), dot: { lead, catches: 0 } }, 100, 0.016, { ...view, right: 108 });
    sizes.push(rects[0]!.w);
  }
  expect(sizes.at(-1)! / sizes[0]!).toBeGreaterThan(1.5);
  sizes.forEach((size, i) => i && expect(size / sizes[i - 1]!).toBeLessThan(1.1));
});

it("the canvas is as sharp as the screen, up to 2 pixels per CSS pixel", () => {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (_, key) => (String(key).startsWith("create") ? () => gradient : () => {}), set: () => true });
  const size = (ratio: number) => {
    vi.stubGlobal("window", { devicePixelRatio: ratio });
    const canvas = { clientWidth: 800, clientHeight: 400, width: 0, height: 0, getContext: () => ctx };
    const state = initialState();
    new Scene(canvas as unknown as HTMLCanvasElement, [{ name: "living room", from: 0 }]).draw(apartment, state, state, 0, 0.016);
    vi.unstubAllGlobals();
    return [canvas.width, canvas.height];
  };
  expect([1, 1.5, 2, 3].map(size)).toEqual([[800, 400], [1200, 600], [1600, 800], [1600, 800]]);
});

it("draws the vacuum where it is now, and the end of a level at the height of its floor", () => {
  const rects: { x: number; w: number; bottom: number }[] = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get: (_, key) => key === "fillRect" ? (x: number, top: number, w: number, h: number) => rects.push({ x, w, bottom: top + h })
      : String(key).startsWith("create") ? () => gradient : () => {},
    set: () => true,
  });
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  const canvas = { getContext: () => ctx, clientWidth: 600, clientHeight: 600, width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const scene = new Scene(canvas, []);
  const level = { id: "t", length: 102, dotRoute: [], solids: [{ x: 90, y: 0, w: 50, h: 2 }], vacuums: [{ x: 10, y: 0, w: 1.8, h: 0.22, to: 200 }] };
  const at = (x: number) => ({ ...initialState(), x: 100, y: 2, vacuum: { at: 0, x } });
  scene.draw(level, at(101), at(102), 0.5, 10);
  // 100 pixels a metre; the cat stands a quarter of the way across.
  expect(rects.some((r) => Math.abs(r.w - 180) < 0.01 && Math.abs(r.x - 300) < 0.01)).toBe(true);
  const doors = rects.find((r) => Math.abs(r.w - 400) < 0.01 && Math.abs(r.x - 190) < 0.01);
  expect(doors?.bottom).toBeCloseTo(300); // 2 metres up
  vi.unstubAllGlobals();
});

it("the wall has windows at every height the cat climbs to", () => {
  const frames = (up: number) => {
    let count = 0;
    const gradient = { addColorStop() {} };
    const ctx = new Proxy({}, {
      get: (_, key) => key === "strokeRect" ? (_x: number, top: number, _w: number, tall: number) => { if (top < 300 && top + tall > 0) count++; } : String(key).startsWith("create") ? () => gradient : () => {},
      set: () => true,
    }) as CanvasRenderingContext2D;
    drawBackground(ctx, { px: (x) => x * 50, py: (y) => 300 - (y - up + 1) * 50, left: 0, right: 12, scale: 50, width: 600, pixels: 300 }, [{ name: "hallway", from: 0 }]);
    return count;
  };
  for (let up = 0; up < 30; up++) expect(frames(up), `${up} metres up`).toBeGreaterThan(0);
});
