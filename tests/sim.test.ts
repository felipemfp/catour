import { expect, it } from "vitest";
import { RunClock } from "../src/game/clock";
import { initialState, step } from "../src/game/sim";
import type { Level, SimState } from "../src/game/types";

const empty: Level = { id: "empty", length: 10_000, solids: [], dotRoute: [] };

function runAt(fps: number, seconds: number): SimState {
  const clock = new RunClock();
  let state = initialState();
  clock.frame(0);
  for (let i = 1; i <= fps * seconds; i++) {
    const target = clock.frame((i * 1000) / fps);
    while (state.tick < target) state = step(state, [], empty);
  }
  return state;
}

it.each([1, 10, 60])("gives an identical state at 30, 60 and 144 fps after %i s", (seconds) => {
  const at60 = runAt(60, seconds);
  expect(at60.tick).toBe(seconds * 120);
  expect(runAt(30, seconds)).toEqual(at60);
  expect(runAt(144, seconds)).toEqual(at60);
});

it("does not jump after the tab was hidden", () => {
  const clock = new RunClock();
  clock.frame(0);
  const before = clock.frame(50);
  clock.pause();
  expect(clock.frame(60_000)).toBe(before);
  expect(clock.frame(60_050)).toBe(before + 6);
});

it("slows down instead of jumping after one very long frame", () => {
  const clock = new RunClock();
  clock.frame(0);
  expect(clock.frame(5_000)).toBeLessThanOrEqual(12);
});

it("accelerates to running speed and stays there", () => {
  const state = runAt(60, 3);
  expect(state.vx).toBe(6);
  expect(state.phase).toBe("run");
});

it("finishes at the end of the level and stops the clock", () => {
  const short: Level = { ...empty, length: 5 };
  let state = initialState();
  for (let i = 0; i < 600; i++) state = step(state, [], short);
  expect(state.phase).toBe("finished");
  expect(state.tick).toBeLessThan(200);
});
