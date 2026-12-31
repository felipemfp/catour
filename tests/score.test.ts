import { expect, it } from "vitest";
import { initialState } from "../src/game/sim";
import { rulesOf } from "../src/shared/levels";
import { score, scoreOf } from "../src/shared/score";
import { summary } from "../src/ui/finish";

it.each([
  [60_000, 3, 6600],
  [130_000, 1, 200],
  [120_000, 0, 0],
  [119_991, 0, 0],
  [119_990, 0, 1],
  [0, 0, 12_000],
])("%i ms with %i catches scores %i", (timeMs, catches, points) => {
  expect(score(timeMs, catches)).toBe(points);
});

it("the finish screen shows a time that adds up to its score", () => {
  for (let tick = 12_880; tick < 12_890; tick++) {
    const shown = summary({ ...initialState(), tick, dot: { lead: 12, catches: 1 } }, 1);
    const byHand = Math.round((120 - parseFloat(shown.time)) * 100) + 200;
    expect(shown.points, `${tick} steps, shown as ${shown.time}`).toBe(`${byHand} points`);
  }
});

it("the finish screen counts catches and runs", () => {
  const end = (catches: number) => ({ ...initialState(), tick: 7200, dot: { lead: 12, catches } });
  expect(summary(end(3), 2)).toEqual({ points: "6600 points", time: "60.00 s", catches: "3 catches", runs: "2 runs this session" });
  expect(summary(end(1), 1)).toEqual({ points: "6200 points", time: "60.00 s", catches: "1 catch", runs: "1 run this session" });
});

it("in a chase, longer is better, by the hundredth of a second", () => {
  const { chase, apartment } = { chase: rulesOf("chase-1")!, apartment: rulesOf("apartment-1")! };
  expect(scoreOf(chase, 83_429, 0)).toBe(8342);
  expect(scoreOf(chase, 83_430, 0)).toBe(8343);
  expect(scoreOf(chase, 300_000, 0)).toBeGreaterThan(scoreOf(chase, 200_000, 0));
  expect(scoreOf(apartment, 60_000, 3)).toBe(6600);
  expect(rulesOf("nowhere")).toBeUndefined();
});
