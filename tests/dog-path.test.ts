import { createCanvas } from "@napi-rs/canvas";
import { describe, expect, it } from "vitest";
import { drawDog } from "../src/dog/draw";
import { Follower, passing } from "../src/dog/path";
import { NOSE, running, solveDog, type DogPose } from "../src/dog/poses";
import { chase, startChase } from "../src/game/chase";
import type { SimState, Solid } from "../src/game/types";
import { lay, PIECES, street, type StreetLook, type StreetThing } from "../src/levels/street";
import { Ending } from "../src/render/ending";
import { flee, randomly } from "./runner";

const M = 40;
const [WIDE, TALL] = [3.4, 4.4];
const [COLUMNS, ROWS] = [WIDE * M, TALL * M];
const canvas = createCanvas(COLUMNS, ROWS);
const ctx = canvas.getContext("2d", { willReadFrequently: true });

/** How deep the drawn dog reaches into the things around it, or into the ground, in metres. Looks at every pixel. */
function depth({ x, y, pose }: { x: number; y: number; pose: DogPose }, solids: readonly Solid[]): number {
  const left = x - 2.4;
  const near = solids.filter((o) => o.x < x + 0.6 && o.x + o.w > x - 2);
  if (!near.length && y === 0) return 0;
  ctx.clearRect(0, 0, COLUMNS, ROWS);
  drawDog(ctx as unknown as CanvasRenderingContext2D, pose, 2.4 * M, (TALL - 0.4 - y) * M, M);
  const pixels = new Uint32Array(ctx.getImageData(0, 0, COLUMNS, ROWS).data.buffer);
  let deepest = 0;
  for (let row = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++) {
    if (pixels[row * COLUMNS + column]! >>> 24 < 128) continue;
    const [px, py] = [left + (column + 0.5) / M, TALL - 0.4 - (row + 0.5) / M];
    deepest = Math.max(deepest, -py);
    for (const o of near) deepest = Math.max(deepest, Math.min(px - o.x, o.x + o.w - px, py - o.y, o.y + o.h - py));
  }
  return deepest;
}
const ALLOWED = 0.06;

const ALL = lay(PIECES.flat());
const things = ALL.solids as StreetThing[];
const at = (x: number, solids: readonly Solid[] = things) => ({ x, ...passing(x, solids) });

describe("the dog on its way along the street", () => {
  it("goes through nothing, whatever stands there", () => {
    for (let x = 0; x < ALL.length - 90; x += 0.11) {
      const deep = depth(at(x), things);
      if (deep > ALLOWED) {
        const o = things.find((t) => x < t.x + t.w + 1.5)!;
        expect.fail(`${deep.toFixed(2)} m into the ${o.look}, with the nose ${(x - o.x).toFixed(2)} m along`);
      }
    }
  });
  it("never jumps from one place or shape to another", () => {
    const joints = (x: number) => {
      const { y, pose } = at(x);
      const d = solveDog(pose);
      const [cos, sin] = [Math.cos(pose.tilt), Math.sin(pose.tilt)];
      return [d.hip, d.chest, d.head, ...d.legs.map((l) => l.toe)].map((p) => ({ x: 2 * (p.x * cos - p.y * sin), y: y + 2 * (p.x * sin + p.y * cos) }));
    };
    let last = joints(0);
    for (let x = 0.02; x < ALL.length - 90; x += 0.02) {
      const now = joints(x);
      now.forEach((p, i) => expect(Math.hypot(p.x - last[i]!.x, p.y - last[i]!.y), `joint ${i} at ${x.toFixed(2)}`).toBeLessThan(0.17));
      last = now;
    }
  });
  it("turns into a leap and out of it bit by bit", () => {
    for (let x = 0; x < ALL.length - 90; x += 0.05) {
      const turn = Math.abs(at(x + 0.1).pose.tilt - at(x).pose.tilt);
      expect(turn, `within 10 cm at ${x.toFixed(2)}`).toBeLessThan(0.3);
    }
  });
  it("is drawn turned upwards when it climbs", () => {
    const top = (tilt: number) => {
      ctx.clearRect(0, 0, COLUMNS, ROWS);
      drawDog(ctx as unknown as CanvasRenderingContext2D, { ...running(0), tilt }, 2.4 * M, 3 * M, M);
      const pixels = new Uint32Array(ctx.getImageData(0, 0, COLUMNS, ROWS).data.buffer);
      return pixels.findIndex((p) => p >>> 24 > 128) / COLUMNS / M;
    };
    expect(top(0) - top(0.7)).toBeGreaterThan(0.05);
  });
  it("gallops on the ground where nothing is in its way", () => {
    expect(passing(3, things)).toEqual({ y: 0, pose: running(3), aloft: false });
  });
  const middle = (look: StreetLook) => {
    const o = things.find((t) => t.look === look)!;
    return { o, ...passing(o.x + o.w / 2 + NOSE, things) };
  };
  it.each(["bin", "crates", "hydrant", "bench", "planter"] as const)("leaps over the %s", (look) => {
    const { o, y, aloft } = middle(look);
    expect(aloft).toBe(true);
    expect(y).toBeGreaterThan(o.h);
    expect(y).toBeLessThan(o.h + 0.6);
  });
  it.each(["car", "stall", "skip", "van"] as const)("runs along the top of the %s", (look) => {
    const o = things.find((t) => t.look === look)!;
    const landed = Array.from({ length: 100 }, (_, i) => passing(o.x + (i * o.w) / 100 + NOSE, things)).filter((d) => !d.aloft);
    expect(landed.length).toBeGreaterThan(10);
    for (const { y, pose } of landed) expect([y, pose.tilt]).toEqual([expect.closeTo(o.h, 5), expect.closeTo(0, 5)]);
  });
  it.each(["awning", "shutter", "barrier", "lorry"] as const)("goes flat under the %s, on the ground", (look) => {
    const { y, pose, aloft } = middle(look);
    expect([y, pose.flat, aloft]).toEqual([0, 1, false]);
  });
});

describe("the dog behind a cat that stops", () => {
  const bin: Solid[] = [{ x: 20, y: 0, w: 0.6, h: 0.75 }];
  it("finishes its leap instead of hanging in the air", () => {
    for (let x = 19; x < 22.5; x += 0.1) for (const seconds of [1 / 30, 1 / 144]) {
      const dog = new Follower();
      dog.follow(x, 6, bin, seconds);
      let now = dog.follow(x, 6, bin, seconds);
      for (let t = 0; t < 0.7; t += seconds) now = dog.follow(x, 6, bin, seconds);
      expect(now.aloft, `stopped at ${x.toFixed(1)}`).toBe(false);
      expect(now.x - x).toBeLessThan(3.7);
    }
  });
  it("is back at its place once it has run on for a while", () => {
    const dog = new Follower();
    for (let i = 0; i < 60; i++) dog.follow(20.3, 6, bin, 1 / 60);
    expect(dog.follow(20.3, 6, bin, 0).x).toBeGreaterThan(20.6);
    let x = 20.3;
    for (let i = 0; i < 120; i++) dog.follow((x += 0.1), 6, bin, 1 / 60);
    expect(dog.follow(x, 6, bin, 0).x).toBeCloseTo(x, 5);
  });
  it("is never drawn nearer to the cat than 0.4 of its distance, and touches it only at 0", () => {
    const dog = new Follower();
    for (let gap = 6; gap >= 0; gap -= 0.05) expect(dog.follow(20.3, gap, bin, 1 / 60).x).toBeLessThanOrEqual(20.3 + gap * 0.6 + 1e-9);
    expect(dog.follow(20.3, 0, bin, 1 / 60).x).toBeCloseTo(20.3, 9);
  });
  it.each(["van", "skip"] as const)("neither hangs nor slides back close behind a cat that kicks off a %s", (look) => {
    const o = { ...things.find((t) => t.look === look)!, x: 30 };
    const level = { id: "test", length: 100, dotRoute: [], solids: [o] };
    for (const gap of [0.3, 0.4, 0.7, 1.2, 1.6]) for (const kick of [60, 70, 80]) {
      let s: SimState = { ...startChase(), x: 25.5, vx: 6, dog: { gap } };
      const dog = new Follower();
      const seen: { x: number; y: number }[] = [];
      let farthest = 0;
      for (let i = 0; i < 260 && s.phase !== "finished"; i++) {
        s = chase(s, i === 20 || i === kick ? ["leap"] : [], level);
        if (i % 2) continue;
        const now = dog.follow(s.x - s.dog!.gap, s.dog!.gap, level.solids, 1 / 60);
        const where = `${gap} m behind, kick at ${kick}, after ${i} steps`;
        expect(depth(now, level.solids), where).toBeLessThanOrEqual(ALLOWED);
        expect(now.x, where).toBeLessThanOrEqual(s.x + 1e-9);
        farthest = Math.max(farthest, now.x);
        expect(farthest - now.x, `back, ${where}`).toBeLessThan(0.1);
        seen.push(now);
        const lately = seen.slice(-10);
        const moved = lately.slice(1).reduce((sum, p, k) => sum + Math.hypot(p.x - lately[k]!.x, p.y - lately[k]!.y), 0);
        if (lately.length === 10 && now.y > 0.12 && now.y < o.h) expect(moved, `hangs, ${where}`).toBeGreaterThan(0.2);
        if (seen.length > 1) expect(Math.abs(now.y - seen.at(-2)!.y), `jumps, ${where}`).toBeLessThan(0.45);
      }
    }
  });
  it("in whole runs of a clumsy cat it goes through nothing, hardly ever hangs, and stays where the rules put it for most of the time", () => {
    let [frames, away, hangs, longest] = [0, 0, 0, 0];
    for (let seed = 1; seed < 7; seed++) {
      const { solids, ...level } = street(seed);
      const near = solids.filter((o) => o.x < 700);
      const { states } = flee({ ...level, solids: near }, { error: 60, misses: 0.06, random: randomly(seed) }, (s) => s.x > 600);
      const dog = new Follower();
      let last = -8;
      let still = 0;
      for (let i = 2; i < states.length; i += 2) {
        const { x, dog: { gap } = { gap: 0 } } = states[i]!;
        const now = dog.follow(x - gap, gap, near, 1 / 60);
        frames++;
        if (Math.abs(now.x - x + gap) > 0.05) away++;
        still = now.aloft && now.x - last < 0.02 ? still + 1 : 0;
        if (still) hangs++;
        longest = Math.max(longest, still);
        expect(now.x - last, `backwards after ${i / 120} s`).toBeGreaterThan(-0.06);
        last = now.x;
        if (i % 14 === 0) expect(depth(now, near), `after ${i / 120} s of street ${seed}`).toBeLessThanOrEqual(ALLOWED);
      }
    }
    expect(away / frames).toBeLessThan(0.2);
    expect(hangs / frames).toBeLessThan(0.002);
    expect(longest / 60).toBeLessThan(0.15);
  });
});

describe("the ending", () => {
  it("goes through nothing either, and stops on clear ground, wherever the cat was caught", () => {
    for (const o of things) for (let x = o.x - 2; x < o.x + o.w + 1; x += 0.61) {
      const ending = new Ending({ x, y: 0 }, x, things);
      const start = passing(x, things);
      expect(ending.dog.y).toBeCloseTo(start.y, 5);
      let last = ending.dog;
      for (let t = 0; t < 1.28; t += 0.08) {
        ending.advance(0.08);
        const { dog } = ending;
        const where = `caught ${(x - o.x).toFixed(2)} m along the ${o.look}, after ${t.toFixed(2)} s`;
        expect(depth(dog, things), where).toBeLessThanOrEqual(ALLOWED);
        expect(Math.abs(dog.y - last.y), where).toBeLessThan(1.2);
        last = dog;
      }
      expect([last.y, last.pose.tilt, last.pose.flat]).toEqual([0, 0, 0].map((v) => expect.closeTo(v, 5)));
    }
  });
});

