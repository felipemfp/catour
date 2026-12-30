import { expect, it, vi } from "vitest";
import { initialState, step } from "../src/game/sim";
import { CHOICES } from "../src/levels";
import { apartment } from "../src/levels/apartment";
import { rooftops } from "../src/levels/rooftops";
import { drawBackground, drawSolid, drawVacuum, indoors } from "../src/render/apartment";
import type { Level, Solid } from "../src/game/types";
import { LaserDot } from "../src/render/dot";
import { neighbour } from "../src/levels/neighbour";
import { shop } from "../src/levels/shop";
import { stairwell } from "../src/levels/stairwell";
import { nextDoor, type HomeThing } from "../src/render/nextdoor";
import { inTheShop, type ShopThing } from "../src/render/shop";
import { upTheStairs, type StairThing } from "../src/render/stairwell";
import { onTheStreet } from "../src/render/street";
import { lay, PIECES } from "../src/levels/street";
import { overTheRoofs, type RoofThing } from "../src/render/rooftops";
import { HEADROOM, Scene } from "../src/render/scene";
import type { Scenery, View } from "../src/render/scenery";
import type { Sharpness } from "../src/render/sharpness";

/** A stand-in canvas that remembers rectangles and circles, with one pixel per metre and y up. */
function fakeCanvas() {
  const rects: { x: number; top: number; w: number; h: number }[] = [];
  const circles: { x: number; y: number; radius: number }[] = [];
  const glows: number[] = [];
  /** How far down each glow is. */
  const depths: number[] = [];
  /** Corners of lines, shapes and frames. */
  const points: { x: number; y: number }[] = [];
  const point = (x: number, y: number) => points.push({ x, y });
  const corners = (x: number, y: number, w: number, h: number) => (point(x, y), point(x + w, y + h));
  const nothing = () => {};
  const ctx = {
    fillRect: (x: number, top: number, w: number, h: number) => rects.push({ x, top, w, h }),
    arc: (x: number, y: number, radius: number) => circles.push({ x, y, radius }),
    createRadialGradient: (x: number, y: number) => (glows.push(x), depths.push(y), { addColorStop: nothing }),
    beginPath: nothing, moveTo: point, lineTo: point, stroke: nothing, fill: nothing,
    strokeRect: corners, roundRect: corners, ellipse: nothing,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, circles, glows, depths, points };
}
const view: View = { px: (x) => x, py: (y) => -y, left: 0, right: 500, scale: 1, width: 500, pixels: 10 };

const roofs = overTheRoofs(rooftops.solids);
const DRAWN: [string, Scenery["solid"], Solid[]][] = [["apartment", drawSolid, apartment.solids], ["rooftops", roofs.solid, rooftops.solids], ["stairwell", upTheStairs(stairwell).solid, stairwell.solids], ["shop", inTheShop.solid, shop.solids], ["next door", nextDoor(neighbour).solid, neighbour.solids], ["street", onTheStreet.solid, lay(PIECES.flat()).solids], ["vacuums", drawVacuum, neighbour.vacuums!]];
it.each(DRAWN)("%s: draws every solid as exactly its collision box, with nothing sticking out", (_, draw, solids) => {
  const M = 100; // pixels in a metre, as on a small phone
  const close: View = { ...view, px: (x) => x * M, py: (y) => -y * M, scale: M };
  for (const o of solids) {
    const { ctx, rects, circles, points } = fakeCanvas();
    draw(ctx, o, close);
    const name = `${(o as { look?: string }).look} at ${o.x}`;
    const xs = [...rects.flatMap((r) => [r.x, r.x + r.w]), ...points.map((p) => p.x), ...circles.flatMap((c) => [c.x - c.radius, c.x + c.radius])];
    const ys = [...rects.flatMap((r) => [r.top, r.top + r.h]), ...points.map((p) => p.y), ...circles.flatMap((c) => [c.y - c.radius, c.y + c.radius])];
    expect(Math.min(...xs), name).toBeGreaterThanOrEqual(o.x * M - 1e-6);
    expect(Math.max(...xs), name).toBeLessThanOrEqual((o.x + o.w) * M + 1e-6);
    expect(Math.min(...ys), name).toBeGreaterThanOrEqual(-(o.y + o.h) * M - 1e-6);
    expect(Math.max(...ys), name).toBeLessThanOrEqual(-o.y * M + 1e-6);
    if (name.startsWith("plant ")) continue; // a pot with leaves, not a block
    expect(rects[0], name).toEqual({ x: o.x * M, top: -(o.y + o.h) * M, w: o.w * M, h: o.h * M });
  }
});

/** What the cat stands on, or climbs. */
const WAYS = ["roof", "plank", "floor", "board", "rug", "shelf", "banner", "carpet"];
it.each([["rooftops", rooftops.solids], ["stairwell", stairwell.solids], ["shop", shop.solids], ["next door", neighbour.solids]])("%s: no two obstacles in a row look the same", (_, solids) => {
  const looks = (solids as (RoofThing | StairThing | ShopThing | HomeThing)[]).map((o) => o.look);
  expect(looks.every(Boolean)).toBe(true);
  const obstacles = looks.filter((look) => !WAYS.includes(look));
  obstacles.forEach((look, i) => expect(look, `obstacle ${i}`).not.toBe(obstacles[i - 1]));
  expect(new Set(looks).size).toBeGreaterThanOrEqual(8);
});

it("stairwell: decoration keeps clear of the obstacles, the walls and the places where the cat lands", () => {
  const M = 100;
  const { ctx, rects, points } = fakeCanvas();
  upTheStairs(stairwell).floor(ctx, { ...view, left: -20, right: 500, px: (x) => x * M, py: (y) => -y * M, scale: M, pixels: -1000000 });
  const xs = [...rects.flatMap((r) => [{ x: r.x, y: r.top }, { x: r.x + r.w, y: r.top }]), ...points].map(({ x, y }) => ({ x: x / M, y: -y / M }));
  expect(xs.length).toBeGreaterThan(300);
  for (const o of stairwell.solids as StairThing[]) {
    const [from, to] = o.look === "floor" ? [o.x - 0.7, o.x + 2] : [o.x, o.x + o.w];
    const near = xs.filter((p) => p.x > from && p.x < to && p.y > (o.from ?? o.y - 0.2) && p.y < o.y + o.h + 0.5);
    if (o.look !== "board") expect(near, `${o.look} at ${o.x}`).toEqual([]);
  }
  expect(xs.filter((p) => p.y > 20 && p.x > stairwell.length - 8 && p.x < stairwell.length + 6), "at the way out").toEqual([]);
});

const INSIDE: [string, Scenery, Solid[]][] = [["shop", inTheShop, shop.solids], ["next door", nextDoor(neighbour), neighbour.solids]];
it.each(INSIDE)("%s: no decoration moves along with the obstacles, so none can hang or stand where the cat flies or lands", (_, scenery) => {
  const M = 100;
  const { ctx, rects, circles, points } = fakeCanvas();
  scenery.floor(ctx, { ...view, left: -20, right: 500, px: (x) => x * M, py: (y) => -y * M, scale: M, pixels: 100 });
  expect(rects.length).toBeGreaterThan(100);
  const above = [...rects.map((r) => r.top), ...points.map((q) => q.y), ...circles.map((c) => c.y - c.radius)].filter((top) => top < -0.05 * M);
  expect(above).toEqual([]);
});

it.each(INSIDE)("%s: nothing stands in the way of a cat that runs over things or below the shelves", (_, scenery, solids) => {
  const M = 100;
  const close: View = { ...view, px: (x) => x * M, py: (y) => -y * M, scale: M };
  const things = solids as (ShopThing | HomeThing)[];
  for (const o of things) {
    const { ctx, rects, circles, points } = fakeCanvas();
    scenery.behind(ctx, o, close);
    const drawn = [...rects.map((r) => ({ x: r.x, to: r.x + r.w, y: -(r.top + r.h), top: -r.top })), ...circles.map((c) => ({ x: c.x - c.radius, to: c.x + c.radius, y: -c.y - c.radius, top: -c.y + c.radius })), ...points.map((q) => ({ x: q.x, to: q.x, y: -q.y, top: -q.y }))]
      .map((r) => ({ x: r.x / M, to: r.to / M, y: r.y / M, top: r.top / M }));
    if (o.look === "shelf") {
      // Only thin posts reach down to where the cat runs, and none where something stands: it can go under that or over it.
      const others = things.filter((t) => t.y < 1 && !t.clingable && t.x < o.x + o.w && t.x + t.w > o.x);
      for (const r of drawn) {
        if (r.y > 2.25) continue;
        expect(r.to - r.x, `under the shelf at ${o.x}`).toBeLessThan(0.15);
        for (const t of others) expect(r.to < t.x || r.x > t.x + t.w, `${r.x} is at the ${t.look} below the shelf at ${o.x}`).toBe(true);
      }
    } else if (o.w >= 2) {
      const top = o.y + o.h;
      expect(drawn.filter((r) => r.top > top + 0.15 && r.y < top + 2), `on the ${o.look} at ${o.x}`).toEqual([]);
    }
  }
});

it("next door: below the furniture that a vacuum drives under there are only thin legs, so that the gap is seen", () => {
  const M = 100;
  const scenery = nextDoor(neighbour);
  const under = neighbour.solids.filter((o) => o.y > 0.3 && o.y < 0.5);
  expect(under.length).toBeGreaterThan(12);
  for (const o of under) {
    const { ctx, rects, circles, points } = fakeCanvas();
    scenery.behind(ctx, o, { ...view, px: (x) => x * M, py: (y) => -y * M, scale: M });
    const low = rects.filter((r) => -(r.top + r.h) < (o.y - 0.05) * M);
    const name = `${(o as HomeThing).look} at ${o.x}`;
    expect(low.length, name).toBeGreaterThanOrEqual(2);
    for (const r of low) expect(r.w, name).toBeLessThanOrEqual(0.1 * M);
    expect([...circles, ...points].filter((q) => -q.y < (o.y - 0.05) * M), name).toEqual([]);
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

it("the dot waits at the top or bottom edge while it is beyond it", () => {
  const depth = (bottom: number) => {
    const { ctx, depths } = fakeCanvas();
    const from: View = { ...view, py: (y) => 600 - (y - bottom) * 100, scale: 100, pixels: 600 };
    new LaserDot().draw(ctx, apartment, { ...initialState(), dot: { lead: 3, catches: 0 } }, 100, 0.016, from);
    return depths[0]!;
  };
  expect(depth(50)).toBeCloseTo(585); // the dot is far below the picture
  expect(depth(-50)).toBeCloseTo(15);
  expect(depth(-2)).toBeGreaterThan(100); // in the picture: left alone
  expect(depth(-2)).toBeLessThan(500);
});

it("the dot slides up the front of a thing and down behind it instead of jumping", () => {
  const level = { id: "t", length: 100, solids: [{ x: 20, y: 0, w: 4, h: 1 }], dotRoute: [{ x: 0, y: 0.15 }, { x: 100, y: 0.15 }] };
  const dot = new LaserDot();
  const heights: number[] = [];
  for (let x = 15; x < 26; x += 0.1) {
    const { ctx, depths } = fakeCanvas();
    dot.draw(ctx, level, { ...initialState(), dot: { lead: 2, catches: 0 } }, x, 1 / 60, { ...view, py: (y) => 50 - y, pixels: 100 });
    heights.push(50 - depths[0]!);
  }
  expect(Math.max(...heights)).toBeCloseTo(1.15, 1);
  expect(heights.at(-1)).toBeCloseTo(0.15, 1);
  heights.forEach((h, i) => i && expect(Math.abs(h - heights[i - 1]!)).toBeLessThan(0.55));
  // It is quick, or it would lag behind the place where it can be caught.
  expect(heights.filter((h) => h > 0.2 && h < 1.1).length).toBeLessThan(10);
});

const THING: Level = { id: "t", length: 200, solids: [{ x: 20, y: 0, w: 4, h: 1.9 }], dotRoute: [{ x: 0, y: 0.15 }, { x: 200, y: 0.15 }] };
const UP: View = { ...view, py: (y) => 50 - y, pixels: 100 };

it("the dot that waits at the edge of the screen is not inside what stands there", () => {
  const { ctx, glows, depths } = fakeCanvas();
  // The dot itself is already past the thing, 28 metres along.
  new LaserDot().draw(ctx, THING, { ...initialState(), dot: { lead: 12, catches: 0 } }, 15.75, 1 / 60, { ...UP, right: 22 });
  expect(glows[0]).toBeCloseTo(21.85);
  expect(50 - depths[0]!).toBeCloseTo(2.05);
});

it("a catch flashes at the cat, also while the dot is still sliding up the side of something", () => {
  const dot = new LaserDot();
  const at = (lead: number, catches: number) => ({ ...initialState(), dot: { lead, catches } });
  dot.draw(fakeCanvas().ctx, THING, at(0.5, 0), 19.2, 1 / 60, UP); // the dot is in front of the thing
  const after = fakeCanvas();
  dot.draw(after.ctx, THING, at(12, 1), 19.3, 1 / 60, UP); // and was caught on top of it
  expect(50 - after.circles[0]!.y).toBeCloseTo(2.05);
});

it.each(CHOICES.map((c) => [c.level.id, c.level] as const))("%s: in a whole run, the dot is drawn inside something only for the moment in which it slides past a side", (_, level) => {
  // As much as a phone and a computer show to the right of the cat, with a leap now and then or none at all.
  for (const [ahead, every] of [[10, 0], [10, 130], [8, 170]] as const) {
    const dot = new LaserDot();
    let s = initialState();
    let inside = 0;
    while (s.phase !== "finished") {
      for (let i = 0; i < 2; i++) s = step(s, every && s.tick % every === 0 ? [s.tick % 3 ? "leap" : "slip"] : [], level);
      const { ctx, glows, depths } = fakeCanvas();
      dot.draw(ctx, level, s, s.x, 1 / 60, { ...UP, right: s.x + ahead });
      const [x, y] = [glows[0]!, 50 - depths[0]!];
      inside = level.solids.some((o) => x > o.x && x < o.x + o.w && y > o.y + 0.01 && y < o.y + o.h - 0.01) ? inside + 1 : 0;
      if (inside > 7) expect.fail(`inside something at ${x.toFixed(1)}, ${y.toFixed(1)} high, with the cat at ${s.x.toFixed(1)}`);
    }
  }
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
    new Scene(canvas as unknown as HTMLCanvasElement, indoors([{ name: "living room", from: 0 }])).draw(apartment, state, state, 0, 0.016);
    vi.unstubAllGlobals();
    return [canvas.width, canvas.height];
  };
  expect([1, 1.5, 2, 3].map(size)).toEqual([[800, 400], [1200, 600], [1600, 800], [1600, 800]]);
});

it("the canvas gets smaller when the machine cannot keep up", () => {
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, { get: (_, key) => (String(key).startsWith("create") ? () => gradient : () => {}), set: () => true });
  const canvas = { clientWidth: 800, clientHeight: 400, width: 0, height: 0, getContext: () => ctx };
  const sharpness = { most: 2 } as Sharpness;
  const scene = new Scene(canvas as unknown as HTMLCanvasElement, indoors([]), false, sharpness);
  const size = (ratio: number, most: number) => {
    vi.stubGlobal("window", { devicePixelRatio: ratio });
    Object.assign(sharpness, { most });
    scene.draw(apartment, initialState(), initialState(), 0, 0.016);
    vi.unstubAllGlobals();
    return canvas.width;
  };
  expect([size(2, 2), size(2, 1.5), size(2, 1), size(1.25, 1.5), size(1, 1.5)]).toEqual([1600, 1200, 800, 1000, 800]);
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
  const scene = new Scene(canvas, indoors([]));
  const level = { id: "t", length: 102, dotRoute: [], solids: [{ x: 90, y: 0, w: 50, h: 2 }], vacuums: [{ x: 10, y: 0, w: 1.8, h: 0.22, to: 200 }] };
  const at = (x: number) => ({ ...initialState(), x: 100, y: 2, vacuum: { at: 0, x } });
  scene.draw(level, at(101), at(102), 0.5, 10);
  // 100 pixels a metre; the cat stands a quarter of the way across.
  expect(rects.some((r) => Math.abs(r.w - 180) < 0.01 && Math.abs(r.x - 300) < 0.01)).toBe(true);
  const doors = rects.find((r) => Math.abs(r.w - 400) < 0.01 && Math.abs(r.x - 190) < 0.01);
  expect(doors?.bottom).toBeCloseTo(300); // 2 metres up
  vi.unstubAllGlobals();
});

it("high roofs in a row look different, and nothing stands where the cat lands on them", () => {
  const high = rooftops.solids.filter((o) => (o as RoofThing).look === "roof");
  const drawn = high.map((o) => {
    const { ctx, rects, points } = fakeCanvas();
    roofs.behind(ctx, o, view);
    const xs = [...rects.map((r) => r.x), ...points.map((p) => p.x)].map((x) => x - o.x);
    expect(Math.min(...xs), `roof at ${o.x}`).toBeGreaterThan(4);
    return xs.slice(0, 4).map((x) => x.toFixed(2)).join();
  });
  drawn.forEach((roof, i) => expect(roof, `roof ${i}`).not.toBe(drawn[i - 1]));
});

it("decoration on the roofs keeps clear of the obstacles", () => {
  const M = 100;
  const all: View = { ...view, left: -20, right: 500, px: (x) => x * M, py: (y) => -y * M, scale: M, width: 0, pixels: -1000 };
  const { ctx, rects, points } = fakeCanvas();
  roofs.floor(ctx, all);
  for (const o of rooftops.solids) if ((o as RoofThing).look === "roof") roofs.behind(ctx, o, all);
  expect(rects.length).toBeGreaterThan(100);
  const xs = [...rects.flatMap((r) => [{ x: r.x, y: r.top }, { x: r.x + r.w, y: r.top }]), ...points];
  for (const o of rooftops.solids) {
    const { look } = o as RoofThing;
    if (look === "roof" || look === "plank" || look === "sheet") continue;
    const roof = o.y > 1 ? 1.9 : 0; // decoration on the roof that it stands on
    const near = xs.filter((p) => p.x > o.x * M && p.x < (o.x + o.w) * M && -p.y > roof * M && -p.y < (roof + 1.8) * M);
    expect(near, `${look} at ${o.x}`).toEqual([]);
  }
});

it("stairwell: from every floor one sees what is above it, and the dot", () => {
  const { headroom = HEADROOM } = upTheStairs(stairwell);
  for (const o of stairwell.solids as StairThing[]) {
    if (o.look !== "floor" && o.look !== "board") continue;
    const under = o.look === "floor" ? o.h : o.y - 2.7; // the floor below the boards
    const top = Math.max(0, under - headroom) + 5; // six metres of picture, one of them below the camera
    expect(top, `${o.look} at ${o.x}`).toBeGreaterThan(o.y + o.h + 0.2);
    for (const dot of stairwell.dotRoute) if (dot.x >= o.x && dot.x < o.x + o.w) expect(top, `the dot at ${dot.x}`).toBeGreaterThan(dot.y + 0.2);
    // And from the boards down to the dot on the floor.
    if (o.look === "board") expect(headroom + 1).toBeGreaterThan(o.y + o.h - under - 0.15);
  }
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
