import { describe, expect, it } from "vitest";
import { CatAnimator } from "../src/cat/animator";
import { POSES, STRIDE, strideAfter } from "../src/cat/poses";
import { sampleState } from "../src/cat/sample";
import { solve } from "../src/cat/rig";
import { Tail } from "../src/cat/tail";
import { initialState, step } from "../src/game/sim";
import type { Level, Move, Phase } from "../src/game/types";
import { joints } from "./rig.test";

const phases = Object.keys(POSES) as Phase[];
const FRAME = 1 / 60;

function biggestStep(from: Phase, to: Phase, stay: number, x: number): number {
  const cat = new CatAnimator();
  let base = { ...initialState(), x };
  let last = null as ReturnType<typeof joints> | null;
  let biggest = 0;
  for (const phase of [from, to]) {
    let state = base;
    for (let t = 0; t <= stay; t += 2) {
      state = sampleState(phase, t, base);
      const now = joints(solve(cat.advance(state, FRAME)));
      last?.forEach((p, i) => (biggest = Math.max(biggest, Math.hypot(p.x - now[i]!.x, p.y - now[i]!.y))));
      last = now;
    }
    base = state;
  }
  return biggest;
}

it.each(phases)("changing from %s never jerks a joint", (from) => {
  for (const to of phases) {
    // At a sprint, a planted foot alone moves 18 cm under the body in every frame.
    const limit = [from, to].includes("pounce") ? 11 / 60 + 0.06 : 0.15;
    for (const stay of [6, 17, 24, 36, 48]) {
      // The stride can be anywhere in its cycle when the phase changes.
      for (let x = 0; x < STRIDE; x += STRIDE / 10) {
        const step = biggestStep(from, to, stay, x);
        if (step >= limit) expect.fail(`${from} to ${to} after ${stay} at ${x}: ${step}`);
      }
    }
  }
});

it("slip and squeeze fit under a gap 0.2 m high", () => {
  for (const phase of ["slip", "squeeze"] as const) {
    for (let t = 0; t < 120; t += 3) {
      const cat = solve(POSES[phase](sampleState(phase, t, initialState())));
      const top = Math.max(cat.hip.y + 0.06, cat.mid.y + 0.056, cat.chest.y + 0.064, cat.head.y + 0.05);
      expect(top).toBeLessThan(0.2);
    }
  }
});

it("no joint goes through the floor", () => {
  for (const phase of ["run", "slip", "brake", "stumble", "squeeze", "finished"] as const) {
    for (let t = 0; t < 60; t++) {
      const cat = solve(POSES[phase](sampleState(phase, t, initialState())));
      for (const p of joints(cat)) expect(p.y, phase).toBeGreaterThan(-0.005);
    }
  }
});

it("feet on the wall touch it", () => {
  // The wall is at the front of the collision box, 0.25 m from its middle.
  const gaps = (phase: Phase) =>
    solve(POSES[phase](sampleState(phase, 9, initialState()))).legs.map((l) => Math.abs(l.toe.x - 0.24));
  for (const phase of ["wall", "cling"] as const) expect(Math.max(...gaps(phase)), phase).toBeLessThan(0.02);
  // Climbing lifts two feet at a time.
  expect(gaps("scramble").sort()[1]).toBeLessThan(0.02);
});

it("a late jump off an edge eases into the leap", () => {
  const cat = new CatAnimator();
  const falling = { ...sampleState("air", 40, initialState()), vy: -2 };
  for (let i = 0; i < 20; i++) cat.advance({ ...falling, phaseTicks: 40 + i }, FRAME);
  const before = joints(solve(cat.advance({ ...falling, phaseTicks: 60 }, FRAME)));
  const after = joints(solve(cat.advance({ ...falling, phaseTicks: 1, vy: 8.3 }, FRAME)));
  before.forEach((p, i) => expect(Math.hypot(p.x - after[i]!.x, p.y - after[i]!.y)).toBeLessThan(0.05));
});

it("a late jump is noticed even when no frame was drawn in between", () => {
  const cat = new CatAnimator();
  const air = { ...initialState(), phase: "air" as const, tick: 100, phaseTicks: 1, vy: -0.2 };
  const before = joints(solve(cat.advance(air, FRAME)));
  const after = joints(solve(cat.advance({ ...air, tick: 102, phaseTicks: 1, vy: 8.3 }, FRAME)));
  const moved = before.map((p, i) => Math.hypot(p.x - after[i]!.x, p.y - after[i]!.y));
  expect(Math.max(...moved)).toBeLessThan(0.08);
});

it("hitting a ceiling eases out of the leap", () => {
  const cat = new CatAnimator();
  const at = (tick: number, vy: number) =>
    joints(solve(cat.advance({ ...initialState(), phase: "air", tick, phaseTicks: tick, vy }, FRAME)));
  const before = at(2, 8);
  const after = at(4, 0);
  const moved = before.map((p, i) => Math.hypot(p.x - after[i]!.x, p.y - after[i]!.y));
  expect(Math.max(...moved)).toBeLessThan(0.08);
});

it("leaps nose up and falls nose down", () => {
  const air = sampleState("air", 0, initialState());
  const up = solve(POSES.air({ ...air, vy: 8 }));
  const down = solve(POSES.air({ ...air, vy: -8 }));
  expect(up.chest.y - up.hip.y).toBeGreaterThan(0.05);
  expect(down.hip.y - down.chest.y).toBeGreaterThan(0.03);
});

it("paws never sink into the floor when a move lands or ends", () => {
  const cues: [string, [number, Move][]][] = [
    ["leap", [[0, "leap"]]], ["pounce and leap", [[0, "pounce"], [14, "leap"]]], ["slip", [[0, "slip"]]],
    ["pounce", [[0, "pounce"]]], ["brake", [[0, "claw"]]], ["drop", [[0, "leap"], [20, "slip"]]],
  ];
  const open: Level = { id: "open", length: 1000, solids: [], dotRoute: [] };
  for (const [name, moves] of cues) {
    for (let start = 120; start < 150; start += 3) {
      const cat = new CatAnimator();
      let s = initialState();
      while (s.tick < start + 200) {
        s = step(s, moves.filter(([at]) => s.tick === start + at).map(([, move]) => move), open);
        if (s.tick % 2) continue;
        const shown = solve(cat.advance(s, FRAME));
        if (s.phase === "air" && s.vy > 0) continue;
        for (const leg of shown.legs) {
          expect(s.y + leg.toe.y, `${name}, step ${s.tick - start}, ${s.phase}`).toBeGreaterThan(-0.01);
        }
      }
    }
  }
});

it("keeps the ears up and the head level while running, leaping and landing", () => {
  const states = [
    ...Array.from({ length: 20 }, (_, i) => sampleState("run", i * 3, initialState())),
    ...Array.from({ length: 20 }, (_, i) => sampleState("pounce", i * 2, initialState())),
    ...Array.from({ length: 18 }, (_, i) => ({ ...sampleState("air", 0, initialState()), vy: 8.5 - i })),
  ];
  for (const state of states) {
    const pose = POSES[state.phase](state);
    expect(pose.earsBack, state.phase).toBeLessThanOrEqual(0.15);
    expect(Math.abs(solve(pose).headAngle), `${state.phase} vy ${state.vy}`).toBeLessThan(0.18);
  }
});

describe("the arc of a leap", () => {
  const at = (vy: number) => solve(POSES.air({ ...sampleState("air", 0, initialState()), vy }));
  const pitch = (vy: number) => Math.atan2(at(vy).chest.y - at(vy).hip.y, at(vy).chest.x - at(vy).hip.x);
  const length = (vy: number) => Math.hypot(at(vy).chest.x - at(vy).hip.x, at(vy).chest.y - at(vy).hip.y);

  it("tips over steadily from nose up to nose down, without wobbling", () => {
    let last = pitch(8.5);
    expect(last).toBeGreaterThan(0.3);
    for (let vy = 8; vy >= -8.5; vy -= 0.5) {
      expect(pitch(vy), `vy ${vy}`).toBeLessThanOrEqual(last + 0.001);
      last = pitch(vy);
    }
    expect(last).toBeLessThan(-0.2);
  });
  it("is long and level at the top, not tucked up", () => {
    expect(Math.abs(pitch(0))).toBeLessThan(0.1);
    expect(length(0)).toBeGreaterThan(length(-8.5));
    const { legs, chest, hip } = at(0);
    for (const leg of [legs[2]!, legs[3]!]) expect(leg.toe.x - chest.x).toBeGreaterThan(0.12);
    for (const leg of [legs[0]!, legs[1]!]) expect(hip.x - leg.toe.x).toBeGreaterThan(0.1);
  });
  it("pushes off with straight hind legs and the front paws folded", () => {
    const { legs, chest } = at(8.5);
    for (const leg of [legs[0]!, legs[1]!]) expect(Math.hypot(leg.toe.x - leg.root.x, leg.toe.y - leg.root.y)).toBeGreaterThan(0.24);
    for (const leg of [legs[2]!, legs[3]!]) expect(Math.hypot(leg.toe.x - chest.x, leg.toe.y - chest.y)).toBeLessThan(0.17);
  });
  it("reaches down for the ground with the front legs before landing", () => {
    const { legs } = at(-8.5);
    const front = Math.max(legs[2]!.toe.y, legs[3]!.toe.y);
    const hind = Math.min(legs[0]!.toe.y, legs[1]!.toe.y);
    expect(front).toBeLessThan(0.05);
    expect(hind).toBeGreaterThan(front + 0.05);
  });
  it("sinks into the landing, more after a longer fall, then stands back up", () => {
    const lowest = (vy: number) => {
      const cat = new CatAnimator();
      cat.advance({ ...initialState(), phase: "air", tick: 1, phaseTicks: 1, vx: 6, vy }, FRAME);
      let low = 1;
      for (let t = 2; t < 40; t += 2) {
        const pose = cat.advance({ ...initialState(), tick: t, phaseTicks: t - 2, vx: 6, x: t / 20 }, FRAME);
        low = Math.min(low, (pose.hipY + pose.chestY) / 2);
      }
      return low;
    };
    expect(lowest(-8.5)).toBeLessThan(lowest(-0.5) - 0.02);
  });
});

it("a leap lands on the front feet", () => {
  const landing = solve(POSES.run({ ...initialState(), vx: 6 }, strideAfter("air") + 0.08));
  const height = (a: number, b: number) => Math.min(landing.legs[a]!.toe.y, landing.legs[b]!.toe.y);
  expect(height(2, 3)).toBeLessThan(0.02);
  expect(height(0, 1)).toBeGreaterThan(0.05);
});

it("no move holds its legs still", () => {
  for (const phase of phases) {
    // Sitting, and bracing for a moment on a wall, are meant to be still.
    if (["finished", "ride", "wall"].includes(phase)) continue;
    const seen = Array.from({ length: 18 }, (_, i) => solve(POSES[phase](sampleState(phase, i * 2, initialState()))));
    const moves = seen[0]!.legs.map((_, leg) => {
      // Relative to the body, so that turning the whole cat does not count.
      const reach = seen.map((s) => Math.hypot(s.legs[leg]!.toe.x - s.legs[leg]!.root.x, s.legs[leg]!.toe.y - s.legs[leg]!.root.y));
      return Math.max(...reach) - Math.min(...reach);
    });
    expect(Math.max(...moves), phase).toBeGreaterThan(0.012);
  }
});

it("planted feet do not slide at the speed the game runs", () => {
  const vx = 6;
  let last = null as ReturnType<typeof solve> | null;
  let planted = 0;
  for (let t = 0; t < 120; t++) {
    const x = (vx * t) / 120;
    const now = solve(POSES.run({ ...initialState(), x, vx }));
    now.legs.forEach((leg, i) => {
      const was = last?.legs[i]!.toe;
      if (!was || leg.toe.y > 0.001 || was.y > 0.001) return;
      planted++;
      expect(Math.abs(leg.toe.x + vx / 120 - was.x)).toBeLessThan(0.005);
    });
    last = now;
  }
  expect(planted).toBeGreaterThan(20);
});

it("does not sit down in mid-air when a leap crosses the finish", () => {
  const leap = { ...sampleState("air", 6, initialState()), y: 1 };
  expect(POSES.finished({ ...leap, phase: "finished" })).toEqual(POSES.air(leap));
});

it("a new run starts from a clean pose", () => {
  const cat = new CatAnimator();
  for (let t = 0; t < 60; t++) cat.advance(sampleState("pounce", t, initialState()), FRAME);
  expect(cat.advance(initialState(), FRAME)).toEqual(new CatAnimator().advance(initialState(), FRAME));
});

it("the tail keeps its length and settles when the cat is still", () => {
  const tail = new Tail();
  const cat = solve(POSES.finished(initialState()));
  let points = tail.advance(cat, -0.5, 0, 0, FRAME);
  for (let i = 0; i < 60; i++) points = tail.advance(cat, -0.5, i * 0.1, 0, FRAME);
  const length = (p: typeof points) => p.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - p[i]!.x, q.y - p[i]!.y), 0);
  expect(length(points)).toBeCloseTo(8 * 0.038, 5);
  for (let i = 0; i < 200; i++) points = tail.advance(cat, -0.5, 6, 0, FRAME);
  const later = tail.advance(cat, -0.5, 6, 0, FRAME);
  later.forEach((p, i) => expect(Math.hypot(p.x - points[i]!.x, p.y - points[i]!.y)).toBeLessThan(0.001));
});

it("the cat sits at the end of a level, also high up, unless it leaps across the line", () => {
  const end = { ...initialState(), phase: "finished" as const };
  expect(POSES.finished({ ...end, y: 25 })).toEqual(POSES.finished(end));
  expect(POSES.finished({ ...end, y: 1, vy: 3 })).not.toEqual(POSES.finished(end));
});
