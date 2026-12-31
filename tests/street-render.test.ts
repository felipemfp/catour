import { createCanvas } from "@napi-rs/canvas";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { drawCat } from "../src/cat/draw";
import { drawDog } from "../src/dog/draw";
import { passing } from "../src/dog/path";
import { barking, crawling, LEAP, NOSE, running, SIZE, SKID, solveDog, STRIDE, type DogPose } from "../src/dog/poses";
import { startChase } from "../src/game/chase";
import { CAT_WIDTH } from "../src/game/collide";
import { initialState } from "../src/game/sim";
import type { Level, Phase, SimState } from "../src/game/types";
import { CHOICES } from "../src/levels";
import { lay, PIECES, street, type StreetLook, type StreetThing } from "../src/levels/street";
import { Ending } from "../src/render/ending";
import { Scene } from "../src/render/scene";
import type { Scenery, View } from "../src/render/scenery";
import { onTheStreet, WALL_TOP } from "../src/render/street";

// What is drawn stays the same; the tests also see where.
vi.mock("../src/cat/draw", async (original) => {
  const real = await original<typeof import("../src/cat/draw")>();
  return { ...real, drawCat: vi.fn(real.drawCat) };
});
vi.mock("../src/dog/draw", async (original) => {
  const real = await original<typeof import("../src/dog/draw")>();
  return { ...real, drawDog: vi.fn(real.drawDog) };
});
beforeEach(() => vi.stubGlobal("window", { devicePixelRatio: 1 }));
afterEach(() => (vi.unstubAllGlobals(), vi.clearAllMocks()));

const [WIDE, TALL] = [240, 120];
const FRAME = 1 / 60;
const ALL = lay(PIECES.flat());
const things = ALL.solids as StreetThing[];
const LOOKS = [...new Set(things.map((o) => o.look))];
const one = (look: StreetLook) => things.find((o) => o.look === look)!;

/** A scene that also tells where in the world the cat and the dog were drawn. */
function watch(level: Level = ALL, scenery: Scenery = onTheStreet) {
  const canvas = Object.assign(createCanvas(WIDE, TALL), { clientWidth: WIDE, clientHeight: TALL });
  let view!: View;
  const scene = new Scene(canvas as unknown as HTMLCanvasElement, { ...scenery, background: (ctx, v) => (view = v, scenery.background(ctx, v)) });
  const metres = (x: number, y: number) => ({ x: view.left + x / view.scale, y: (view.py(0) - y) / view.scale });
  const draw = (state: SimState, seconds = FRAME, previous = state, between = 1) => {
    vi.mocked(drawCat).mockClear();
    vi.mocked(drawDog).mockClear();
    scene.draw(level, previous, state, between, seconds);
    const [cat, dog] = [vi.mocked(drawCat).mock.calls[0]!, vi.mocked(drawDog).mock.calls[0]];
    return {
      cat: metres(cat[4], cat[5]), tail: cat[2], skeleton: cat[1], across: cat[4] / WIDE,
      dog: dog && { ...metres(dog[2], dog[3]), pose: dog[1] as DogPose },
      picture: () => canvas.getContext("2d").getImageData(0, 0, WIDE, TALL).data,
    };
  };
  return { scene, draw };
}
const at = (x: number, gap: number, more: Partial<SimState> = {}): SimState => ({ ...startChase(), tick: 500, x, vx: 6, dog: { gap }, ...more });

describe("the things on the street", () => {
  const M = 100;
  const view: View = { px: (x) => x * M, py: (y) => -y * M, left: 0, right: 500, scale: M, width: 500 * M, pixels: M };
  /** Every point and rectangle that is drawn, in metres. */
  function record(draw: (ctx: CanvasRenderingContext2D) => void) {
    const marks: { x: number; to: number; y: number; top: number }[] = [];
    const add = (x: number, y: number, w = 0, h = 0) => { marks.push({ x: x / M, to: (x + w) / M, y: -(y + h) / M, top: -y / M }); };
    const round = (x: number, y: number, rx: number, ry = rx) => add(x - rx, y - ry, rx * 2, ry * 2);
    const real = createCanvas(1, 1).getContext("2d") as unknown as CanvasRenderingContext2D;
    Object.assign(real, { fillRect: add, strokeRect: add, rect: add, roundRect: add, moveTo: add, lineTo: add, arc: round, ellipse: round });
    draw(real);
    return marks;
  }

  it("have a drawing of their own for each look", () => {
    expect(LOOKS).toHaveLength(13);
    const drawn = LOOKS.map((look) => JSON.stringify(record((ctx) => onTheStreet.solid(ctx, { ...one(look), x: 0, w: 2, h: 1.7 } as StreetThing, view))));
    expect(new Set(drawn).size).toBe(13);
  });

  it.each(LOOKS)("%s: its decoration stays close, and does not look like something to land on or to run into", (look) => {
    const o = one(look);
    const marks = record((ctx) => onTheStreet.behind(ctx, o, view));
    for (const m of marks) {
      expect(m.x).toBeGreaterThan(o.x - 0.45);
      expect(m.to).toBeLessThan(o.x + o.w + 0.45);
      expect(m.top).toBeLessThan(WALL_TOP + 0.6);
      expect(m.y).toBeGreaterThan(-0.11);
      // The cat runs along the top of what is long. Nothing there reaches up to its body.
      if (o.w >= 3) expect(m.top).toBeLessThan(o.y + o.h + 0.15);
    }
  });

  it.each(LOOKS.filter((look) => one(look).y > 0))("%s: the gap below it stays open to the eye", (look) => {
    const o = one(look);
    const low = record((ctx) => onTheStreet.behind(ctx, o, view)).filter((m) => m.y < o.y - 0.03 && m.to > o.x && m.x < o.x + o.w);
    const columns = Array.from({ length: 200 }, (_, i) => o.x + ((i + 0.5) * o.w) / 200);
    expect(columns.filter((x) => low.some((m) => x > m.x && x < m.to)).length / 200).toBeLessThan(0.35);
  });

  it("leave the edge of the wall in sight along the whole street, where the cat can escape to", () => {
    for (const left of [-4, 0, 37.3, 912.6, 17_000]) {
      const here: View = { ...view, left, right: left + 11, width: 11 * M, pixels: 6 * M, px: (x) => (x - left) * M, py: (y) => 5 * M - y * M };
      const tops: { x: number; to: number }[] = [];
      const real = createCanvas(1, 1).getContext("2d") as unknown as CanvasRenderingContext2D;
      const top = 5 * M - WALL_TOP * M;
      Object.assign(real, { fillRect: (x: number, y: number, w: number) => { if (Math.abs(y - top) < 1.01) tops.push({ x, to: x + w }); } });
      onTheStreet.background(real, here);
      onTheStreet.floor(real, here);
      for (let x = 0.5; x < 11 * M; x += 7) expect(tops.some((t) => x >= t.x && x <= t.to), `${x / M} m from the left at ${left}`).toBe(true);
    }
  });

  it("look the same when the same place is drawn again", () => {
    const picture = () => watch(street(3)).draw(at(200, 3)).picture();
    expect(Buffer.from(picture()).equals(Buffer.from(picture()))).toBe(true);
  });
});

describe("the dog's gallop", () => {
  const FRAMES = 400;
  const steps = Array.from({ length: FRAMES * 2 + 1 }, (_, i) => (i * STRIDE) / FRAMES);
  const gallop = steps.map((x) => solveDog(running(x)));

  it("keeps its feet where they are while they stand", () => {
    for (let leg = 0; leg < 4; leg++) {
      let stance: number[] = [];
      let longest = 0;
      gallop.forEach((dog, i) => {
        const { toe } = dog.legs[leg]!;
        if (toe.y * SIZE < 0.006) {
          stance.push(toe.x * SIZE + steps[i]!);
          longest = Math.max(longest, stance.length);
          expect(Math.max(...stance) - Math.min(...stance), `leg ${leg}`).toBeLessThan(0.03);
        } else stance = [];
      });
      expect(longest / FRAMES, "each foot really stands on the ground").toBeGreaterThan(0.12);
    }
  });
  it("never goes through the ground, and never jumps", () => {
    const joints = gallop.map((d) => [d.hip, d.mid, d.chest, d.head, ...d.legs.flatMap((l) => [l.knee, l.ankle, l.toe, l.tip])]);
    joints.forEach((now, i) => {
      for (const p of now) expect(p.y * SIZE).toBeGreaterThan(-0.012);
      if (i) now.forEach((p, k) => expect(Math.hypot(p.x - joints[i - 1]![k]!.x, p.y - joints[i - 1]![k]!.y) * SIZE).toBeLessThan(0.04));
    });
  });
  it("is drawn from the ground up, as large as a dog, with its nose where it should be", () => {
    const M = 200;
    for (let k = 0; k < 8; k++) {
      const canvas = createCanvas(3 * M, 2 * M);
      const ctx = canvas.getContext("2d");
      drawDog(ctx as unknown as CanvasRenderingContext2D, running((k * STRIDE) / 8), 2 * M, 1.5 * M, M);
      const { data } = ctx.getImageData(0, 0, 3 * M, 2 * M);
      let [left, right, top, bottom] = [Infinity, 0, Infinity, 0];
      for (let y = 0; y < 2 * M; y++) for (let x = 0; x < 3 * M; x++) if (data[(y * 3 * M + x) * 4 + 3]! > 128) {
        [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x + 1), Math.min(top, y), Math.max(bottom, y + 1)];
      }
      // A front paw may reach a little further than the nose.
      expect(right / M).toBeGreaterThan(1.98);
      expect(right / M).toBeLessThan(2.12);
      expect(bottom / M).toBeLessThan(1.52);
      expect(1.5 - top / M).toBeGreaterThan(0.6);
      expect(1.5 - top / M).toBeLessThan(1.05);
      expect((right - left) / M).toBeGreaterThan(0.95);
      expect((right - left) / M).toBeLessThan(1.6); // with its tail and its legs stretched out
    }
  });
});

it("the dog can be told from the black cat and from the dark things in every pose", () => {
  const M = 60; // about as large as on a phone
  const poses = [running(0), running(1.2), LEAP, SKID, barking(0.1), crawling(0)];
  poses.forEach((pose, i) => {
    const canvas = createCanvas(3 * M, 2 * M);
    const ctx = canvas.getContext("2d");
    drawDog(ctx as unknown as CanvasRenderingContext2D, pose, 2 * M, 1.5 * M, M);
    const { data } = ctx.getImageData(0, 0, 3 * M, 2 * M);
    let [all, bright] = [0, 0];
    for (let k = 0; k < data.length; k += 4) if (data[k + 3]! > 200) {
      all++;
      if (0.3 * data[k]! + 0.6 * data[k + 1]! + 0.1 * data[k + 2]! > 80) bright++;
    }
    expect(bright / all, `pose ${i}`).toBeGreaterThan(0.18);
  });
});

it("the dog's ear grows out of its head without a gap", () => {
  const M = 400;
  for (const pose of [running(0), running(1.2), LEAP, SKID, barking(0), barking(0.06), barking(0.12)]) {
    const canvas = createCanvas(3 * M, 2 * M);
    const ctx = canvas.getContext("2d");
    drawDog(ctx as unknown as CanvasRenderingContext2D, pose, 2 * M, 1.5 * M, M);
    const colour = (x: number, y: number) => {
      const [cos, sin] = [Math.cos(pose.headTilt), Math.sin(pose.headTilt)];
      const [rx, ry] = [pose.headX + x * cos - y * sin, pose.headY + 0.019 + x * sin + y * cos];
      return [...ctx.getImageData(Math.round((2 - NOSE + rx * SIZE) * M), Math.round((1.5 - ry * SIZE) * M), 1, 1).data].join();
    };
    const skull = colour(0, 0);
    for (const x of [-0.028, -0.022, -0.016, -0.01, -0.004]) for (const y of [0.022, 0.027, 0.032]) expect(colour(x, y), `${x}, ${y}`).toBe(skull);
  }
});

describe("a chase", () => {
  it("shows the dog's nose as far behind the cat as the rules say, on its own way past the things, between two steps too", () => {
    for (const gap of [8, 3.2, 0.4]) for (const y of [0, 1.9]) {
      const { cat, dog } = watch(street(1)).draw(at(100, gap, { y }));
      expect(cat.x - CAT_WIDTH / 2 - dog!.x).toBeCloseTo(gap, 5);
      expect(dog!.y).toBeCloseTo(passing(100 - gap, street(1).solids).y, 5);
    }
    const between = watch(street(1)).draw(at(101, 2), FRAME, at(100, 4), 0.25);
    expect(between.dog!.x).toBeCloseTo(100.25 - 3.5, 5);
  });
  it("moves the dog's legs with the way it runs and not with the time", () => {
    const { draw } = watch(street(1));
    const still = draw(at(8, 3)).dog!.pose;
    expect(draw(at(8, 3), 0.1).dog!.pose).toEqual(still);
    expect(draw(at(8.4, 3), 0).dog!.pose).not.toEqual(still);
  });
  it("lets the dog finish a leap when the cat stops, but not in the pause menu, and forgets it on a restart", () => {
    const { scene, draw } = watch();
    const bin = one("bin");
    const stopped = at(bin.x + 6, 5.4);
    const { dog } = draw(stopped);
    expect(dog!.y).toBeGreaterThan(bin.h);
    for (let i = 0; i < 60; i++) expect(draw(stopped, 0).dog).toEqual(dog);
    for (let i = 0; i < 40; i++) draw(stopped);
    const landed = draw(stopped).dog!;
    expect(landed.y).toBeCloseTo(0, 5);
    expect(landed.x).toBeGreaterThan(dog!.x + 1);
    scene.reset();
    expect(draw(stopped).dog!.x).toBeCloseTo(dog!.x, 5);
  });
  it("leaves more room behind the cat than the other levels, which stay without a dog", () => {
    expect(watch(street(1)).draw(at(100, 3)).across).toBeCloseTo(0.36 + (CAT_WIDTH / 2 * TALL) / 6 / WIDE, 5);
    for (const { level, scenery } of CHOICES) {
      const { across, dog } = watch(level, scenery).draw({ ...initialState(), x: 30, vx: 6 });
      expect(across).toBeCloseTo(0.25 + (CAT_WIDTH / 2 * TALL) / 6 / WIDE, 5);
      expect(dog).toBeUndefined();
    }
  });
  it("lets the cat sit and wait on the empty street behind the menu, at the place where the chase starts", () => {
    const { draw } = watch(street(1));
    const resting = { ...initialState(), phase: "finished" as const };
    draw(resting);
    const { cat, dog, across } = draw(resting, 2);
    expect([cat.x, dog]).toEqual([expect.closeTo(CAT_WIDTH / 2, 5), undefined]);
    expect(cat.y).toBeCloseTo(0, 5);
    expect(across).toBeCloseTo(draw(startChase()).across, 5);
  });
});

const [car, lorry, van] = [one("car"), one("lorry"), one("van")];
const PLACES: [string, SimState][] = [
  ["on the ground", at(3, 0.02, { vx: 1.5, phase: "stumble", phaseTicks: 20 })],
  ["in mid-air", at(car.x - 1.5, 0.02, { y: 1.1, vy: 3, phase: "air", phaseTicks: 20 })],
  ["on a car", at(car.x + 1, 0.02, { y: 1.05 })],
  ["flat under a lorry", at(lorry.x + 2, 0.02, { vx: 1.2, phase: "squeeze", phaseTicks: 60 })],
  ["high above a van", at(van.x + 1, 0.02, { y: 2.9, vy: -1, phase: "air", phaseTicks: 60 })],
];
const caught = (s: SimState): SimState => ({ ...s, phase: "finished" as Phase, phaseTicks: 0, dog: { gap: 0 } });
/** Different lengths of frames, each adding up to a second and more. */
const PACES: [string, number[]][] = [
  ["60 frames a second", [FRAME]], ["frames of 100 ms", [0.1]], ["frames of any length, some of none", [0, 0.1, 0.004, 0, 0.033, 0.016]],
];

describe.each(PLACES)("caught %s", (_, before) => {
  it.each(PACES)("the cat springs to the top of the wall without a jump in the picture: %s", (_, frames) => {
    const { draw } = watch();
    let last = draw(before);
    let time = 0;
    for (let i = 0; time < 1.3; i++) {
      const seconds = frames[i % frames.length]!;
      const now = draw(caught(before), seconds);
      time += seconds;
      // Faster than a sprint, but never from one place to another. The nose had 2 cm to go.
      expect(Math.hypot(now.cat.x - last.cat.x, now.cat.y - last.cat.y), `after ${time} s`).toBeLessThanOrEqual(16 * seconds + 1e-6);
      expect(Math.abs(now.dog!.x - last.dog!.x), `after ${time} s`).toBeLessThanOrEqual(12 * seconds + 0.021);
      if (time >= 1.2) expect(now.dog!.y, `after ${time} s`).toBeCloseTo(0, 5);
      if (time >= 0.7) expect(now.cat.y, `after ${time} s`).toBeCloseTo(WALL_TOP, 5);
      last = now;
    }
  });
  it("then the dog stands below and barks up, and the cat moves its tail", () => {
    const { draw } = watch();
    draw(before);
    for (let i = 0; i < 12; i++) draw(caught(before), 0.1);
    const start = draw(caught(before), 0);
    const jaws: number[] = [];
    const tails: number[] = [];
    for (let i = 0; i < 180; i++) {
      const { cat, dog, tail } = draw(caught(before));
      expect([cat.x, cat.y, dog!.x]).toEqual([start.cat.x, start.cat.y, start.dog!.x].map((v) => expect.closeTo(v, 5)));
      jaws.push(dog!.pose.jaw);
      tails.push(tail.at(-1)!.x);
    }
    // Close enough to be barked at, and not standing on its head.
    expect(Math.abs(start.cat.x - start.dog!.x)).toBeLessThan(1);
    expect(Math.min(...jaws)).toBeLessThan(0.1);
    expect(jaws.filter((jaw, i) => jaw > 0.5 && jaws[i - 1]! <= 0.5).length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...tails) - Math.min(...tails)).toBeGreaterThan(0.03);
  });
  it.each(PACES)("says so in the very picture in which the mouth begins to open, for the sound: %s", (_, frames) => {
    const { scene, draw } = watch();
    draw(before);
    expect(scene.barks).toBe(false);
    let [time, begun] = [0, 0];
    const opened: number[] = [];
    let last = 0;
    for (let i = 0; time < 4; i++) {
      const seconds = frames[i % frames.length]!;
      const { jaw } = draw(caught(before), seconds).dog!.pose;
      time += seconds;
      if (scene.barks) begun = time;
      if (scene.barks) opened.push(time);
      // It pants while it runs, but never this wide.
      if (jaw > 0.6 && last <= 0.6) expect(time - begun, `mouth open after ${time} s`).toBeLessThanOrEqual(0.15);
      last = jaw;
    }
    // Two barks in every 1.1 seconds, the first before the finish screen covers them.
    expect(opened[0]).toBeLessThan(1.3);
    expect(opened.length).toBeGreaterThanOrEqual(5);
    expect(opened.length).toBeLessThanOrEqual(8);
    draw(caught(before), 0);
    expect(scene.barks).toBe(false);
  });
  it("a restart ends it, with the dog far behind again", () => {
    const { scene, draw } = watch();
    draw(before);
    for (let i = 0; i < 40; i++) draw(caught(before));
    scene.reset();
    const { cat, dog, across } = draw(startChase());
    expect([cat.x - CAT_WIDTH / 2, cat.y, dog!.x]).toEqual([0, 0, -8].map((v) => expect.closeTo(v, 5)));
    expect(across).toBeCloseTo(0.36 + (CAT_WIDTH / 2 * TALL) / 6 / WIDE, 5);
  });
});

it("the dog keeps its feet on the ground or above it while it stops and barks", () => {
  for (let t = 0; t < 3; t += 0.01) for (const { toe, tip } of solveDog(barking(t)).legs) expect(Math.min(toe.y, tip.y) * SIZE).toBeGreaterThan(-0.012);
  const { draw } = watch();
  const [, before] = PLACES[0]!;
  draw(before);
  for (let i = 0; i < 100; i++) for (const { toe, tip } of solveDog(draw(caught(before)).dog!.pose).legs) expect(Math.min(toe.y, tip.y) * SIZE).toBeGreaterThan(-0.02);
});

it("the dog comes to a stop where it can be seen", () => {
  const length = NOSE * 1.7;
  for (const o of things) for (let x = o.x - 0.5; x < o.x + o.w; x += 0.5) {
    const ending = new Ending({ x, y: o.y > 0 ? 0 : o.h }, x, things);
    ending.advance(1.3);
    const { dog } = ending;
    const hidden = things.filter((t) => t.y + t.h > 1).reduce((sum, t) => sum + Math.max(0, Math.min(dog.x, t.x + t.w) - Math.max(dog.x - length, t.x)), 0);
    expect(hidden, `caught at the ${o.look}, ${(x - o.x).toFixed(1)} m along`).toBeLessThan(0.25);
  }
});
