import { expect, it } from "vitest";
import { score } from "../src/shared/score";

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
