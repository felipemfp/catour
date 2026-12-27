import { expect, it } from "vitest";
import { initialState, step } from "../src/game/sim";
import type { Move } from "../src/game/types";
import { graybox } from "../src/levels/graybox";
import { play, type Cue } from "./helpers";

/** A good, not perfect, run that uses all four moves. */
const goodRun: Cue[] = [
  { x: 12.6, move: "leap" },
  { x: 20.4, move: "leap" },
  { x: 24.5, move: "pounce" },
  { x: 29, move: "slip" },
  { x: 38.2, move: "leap" },
  { x: 43.8, move: "leap" },
  { x: 51, move: "leap" },
  { x: 60.5, move: "pounce" },
  { x: 63, move: "leap" },
  { x: 65, move: "leap", phase: "wall" },
  { x: 75, move: "slip" },
  { x: 79.4, move: "leap" },
  { x: 85, move: "slip" },
  { x: 88.6, move: "pounce" },
  { x: 94.4, move: "leap" },
  { x: 95, move: "leap", phase: "wall" },
  { x: 95, move: "claw", phase: "wall" },
  { x: 95, move: "leap", phase: "cling" },
  { x: 101.5, move: "pounce" },
  { x: 103.4, move: "leap" },
  { x: 119.4, move: "leap" },
  { x: 124.4, move: "leap" },
  { x: 129.4, move: "leap" },
  { x: 133.5, move: "pounce" },
  { x: 138, move: "slip" },
  { x: 149.3, move: "leap" },
  { x: 153.4, move: "leap" },
  { x: 158.4, move: "leap" },
  { x: 162.2, move: "pounce" },
  { x: 163.4, move: "leap" },
  { x: 181, move: "slip" },
  { x: 187.4, move: "leap" },
];
const seconds = (ticks: number) => ticks / 120;

it("a run using all four moves takes about 30 seconds and never stumbles", () => {
  expect(new Set(goodRun.map((c) => c.move)).size).toBe(4);
  const { end, phases, states } = play(graybox, goodRun);
  const stumbles = states.filter((s, i) => s.phase === "stumble" && states[i - 1]!.phase !== "stumble");
  expect(stumbles.map((s) => s.x.toFixed(1))).toEqual([]);
  expect(phases).toContain("cling");
  expect(seconds(end.tick)).toBeGreaterThan(25);
  expect(seconds(end.tick)).toBeLessThan(35);
});

it("is at least 20% faster than a run with no input, which also finishes", () => {
  const idle = play(graybox).end.tick;
  expect(play(graybox, goodRun).end.tick).toBeLessThan(idle * 0.8);
});

it("mashing keys without looking is at least 15% slower than a good run", () => {
  const good = play(graybox, goodRun).end.tick;
  const patterns: Move[][] = [["leap"], ["pounce"], ["leap", "pounce"], ["leap", "slip"], ["leap", "pounce", "slip"], ["leap", "slip", "pounce", "claw"], ["claw"], ["leap", "claw"], ["leap", "leap", "slip"]];
  // Nobody presses keys at perfectly even times.
  let seed = 5;
  const uneven = () => 0.7 + 0.6 * ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (const pattern of patterns) {
    for (const every of [6, 8, 10, 13, 17, 24, 36]) {
      let state = initialState();
      let presses = 0;
      for (let next = 0; state.phase !== "finished"; ) {
        if (state.tick > 200 * 120) expect.fail(`${pattern} every ${every} steps is stuck at x=${state.x}`);
        const press = state.tick >= next;
        if (press) next += every * uneven();
        state = step(state, press ? [pattern[presses++ % pattern.length]!] : [], graybox);
      }
      expect(state.tick, `${pattern} every ${every} steps`).toBeGreaterThan(good * 1.15);
    }
  }
});

it("the curtain rewards using Claw", () => {
  const kicksOnly = goodRun
    .filter((c) => c.phase !== "cling")
    .map((c): Cue => (c.move === "claw" ? { ...c, move: "leap" } : c));
  expect(play(graybox, kicksOnly).end.tick).toBeGreaterThan(play(graybox, goodRun).end.tick + 60);
});
