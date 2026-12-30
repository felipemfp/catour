import { describe, expect, it } from "vitest";
import { chase, HEAD_START, LONGEST_S, startChase } from "../src/game/chase";
import { CAT_WIDTH } from "../src/game/collide";
import { RunClock } from "../src/game/clock";
import { paceAt, secondsAt, ticksAt } from "../src/game/pace";
import type { Level, Move, SimState, Solid } from "../src/game/types";
import { street } from "../src/levels/street";
import { flee } from "./runner";

const empty: Level = { id: "x", length: 20_000, solids: [], dotRoute: [] };
const having = (...solids: Solid[]): Level => ({ ...empty, solids });
function play(level: Level, moves: Record<number, Move>, steps: number, from = startChase()): SimState[] {
  const states = [from];
  for (let i = 0; i < steps; i++) states.push(chase(states[i]!, moves[i] ? [moves[i]!] : [], level));
  return states;
}
const gaps = (states: SimState[]) => states.map((s) => s.dog!.gap);
const near = (gap: number): SimState => ({ ...startChase(), vx: 6, dog: { gap } });

describe("the dog", () => {
  it("does not get closer to a cat that runs, leaps, or slips under something", () => {
    expect(Math.min(...gaps(play(empty, { 200: "leap" }, 600)))).toBe(HEAD_START);
    const pole = having({ x: 10, y: 0.2, w: 1.6, h: 1.75 });
    const states = play(pole, { 190: "slip" }, 600);
    expect(states.at(-1)!.x).toBeGreaterThan(20);
    expect(Math.min(...gaps(states))).toBe(HEAD_START);
  });
  it("does not get closer during a wall kick", () => {
    const { states, stumbles } = flee(having({ x: 15, y: 0, w: 3, h: 1.9 }), { sprints: false }, (s) => s.x > 25);
    expect([stumbles, states.some((s) => s.phase === "wall")]).toEqual([0, true]);
    expect(Math.min(...gaps(states))).toBe(HEAD_START);
  });
  it.each<[string, Level, Record<number, Move>]>([
    ["running into something", having({ x: 10, y: 0, w: 1, h: 0.6 }), {}],
    ["squeezing under something", having({ x: 10, y: 0.2, w: 1.6, h: 1.75 }), {}],
    ["squeezing under a whole lorry", having({ x: 10, y: 0.2, w: 5, h: 1.75 }), {}],
    ["braking", empty, { 200: "claw" }],
    ["slipping where nothing hangs", empty, { 200: "slip" }],
  ])("gets closer after %s, but one mistake is never the end", (_, level, moves) => {
    const states = play(level, moves, 900);
    expect(states.at(-1)!.dog!.gap).toBeLessThan(HEAD_START);
    expect(states.at(-1)!.phase).not.toBe("finished");
  });
  it("gets closer all the while that the cat falls off a wall it did not kick", () => {
    const { states } = flee(having({ x: 15, y: 0, w: 3, h: 1.9 }), { sprints: false }, (s) => s.phase === "wall");
    const falls = play(having({ x: 15, y: 0, w: 3, h: 1.9 }), {}, 200, states.at(-1)!).filter((s) => s.phase === "twist");
    expect(falls.length).toBeGreaterThan(10);
    expect(falls[0]!.dog!.gap - falls.at(-1)!.dog!.gap).toBeGreaterThan(0.2);
  });
  it("falls back when the cat sprints, but never further than at the start", () => {
    const [before, after] = [near(3), play(empty, { 0: "pounce" }, 120, near(3)).at(-1)!];
    expect(after.dog!.gap).toBeGreaterThan(before.dog!.gap + 0.3);
    const often = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i * 130, "pounce" as const]));
    expect(Math.max(...gaps(play(empty, often, 5200)))).toBeLessThanOrEqual(HEAD_START);
  });
  it("ends the run where the cat is once it has caught up, and then nothing moves any more", () => {
    const states = play(having({ x: 3, y: 0, w: 1, h: 0.6 }), {}, 600, near(0.3));
    const end = states.at(-1)!;
    expect([end.phase, end.dog!.gap]).toEqual(["finished", 0]);
    expect(end.x + CAT_WIDTH).toBeCloseTo(3, 1);
    expect(chase(end, ["leap"], empty)).toBe(end);
  });
  it("catches a cat whose player does nothing within 30 seconds, on every street", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { end } = flee(street(seed), { misses: 1, sprints: false, random: () => 0 });
      expect(secondsAt(end.tick), `seed ${seed}`).toBeLessThan(30);
      expect(secondsAt(end.tick), `seed ${seed}`).toBeGreaterThan(4);
    }
  });
  it("cannot be kept away by braking, slipping or leaping on the spot", () => {
    for (const move of ["claw", "slip"] as Move[]) {
      let s = startChase();
      while (s.phase !== "finished" && s.tick < 120 * 120) s = chase(s, s.phase === "run" ? [move] : [], empty);
      expect(s.phase, move).toBe("finished");
    }
    const wall = having({ x: 6, y: 0, w: 3, h: 40 });
    let s = startChase();
    while (s.phase !== "finished" && s.tick < 120 * 120) s = chase(s, s.tick % 9 === 0 ? ["leap"] : [], wall);
    expect(s.phase).toBe("finished");
  });
});

describe("the pace", () => {
  it("is real time for 90 seconds, and then rises for ever, without a jump", () => {
    expect([ticksAt(0), ticksAt(45), ticksAt(90)]).toEqual([0, 5400, 10_800]);
    expect(paceAt(ticksAt(60))).toBe(1);
    expect(paceAt(ticksAt(91))).toBeLessThan(1.02);
    expect(paceAt(ticksAt(180))).toBeGreaterThan(1.3);
    expect(paceAt(ticksAt(500))).toBeGreaterThan(paceAt(ticksAt(400)) + 0.3);
  });
  it("time and steps lead back to each other", () => {
    for (const seconds of [0, 12.5, 89.99, 90, 90.01, 150, 599]) expect(secondsAt(ticksAt(seconds))).toBeCloseTo(seconds, 6);
  });
  it.each([30, 60, 144])("the clock gives the same steps at %i pictures a second", (hertz) => {
    const clock = new RunClock(ticksAt);
    let steps = 0;
    for (let i = 0; i <= 200 * hertz; i++) steps = clock.frame((i * 1000) / hertz);
    expect(Math.abs(steps - ticksAt(200))).toBeLessThanOrEqual(1);
  });
  it("a perfect player is caught before the server's 10 minutes", () => {
    const { end } = flee({ ...empty }, { sprints: true });
    expect(end.phase).toBe("finished");
    expect(secondsAt(end.tick)).toBeCloseTo(LONGEST_S, 0);
    expect(LONGEST_S).toBeLessThan(600);
  });
});
