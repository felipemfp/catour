import { expect, it } from "vitest";
import { CatAnimator } from "../src/cat/animator";
import { POSES } from "../src/cat/poses";
import { sampleState } from "../src/cat/sample";
import { solve } from "../src/cat/rig";
import { Tail } from "../src/cat/tail";
import { initialState } from "../src/game/sim";
import type { Phase } from "../src/game/types";
import { joints } from "./rig.test";

const phases = Object.keys(POSES) as Phase[];
const FRAME = 1 / 60;

function biggestStep(from: Phase, to: Phase, stay: number): number {
  const cat = new CatAnimator();
  let base = initialState();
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

it.each(phases)("changing from %s never jerks a joint more than 15 cm in a frame", (from) => {
  for (const to of phases) {
    for (const stay of [6, 11, 17, 24, 31, 40, 48]) {
      expect(biggestStep(from, to, stay), `${from} to ${to} after ${stay}`).toBeLessThan(0.15);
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
