import { expect, it } from "vitest";
import { SwipeReader } from "../src/input/swipe";

/** Feeds a finger path and returns the move seen at each point, then the one on lifting. */
function path(...points: [number, number][]) {
  const reader = new SwipeReader();
  const [first, ...rest] = points;
  reader.down(1, ...first!);
  const last = points.at(-1)!;
  return { during: rest.map((p) => reader.move(1, ...p)), lift: reader.up(1, ...last) };
}

it.each([
  ["leap", 3, -30], ["slip", -3, 30], ["pounce", 30, 3], ["claw", -30, -3],
] as const)("recognizes %s by its main direction", (move, dx, dy) => {
  expect(path([200, 200], [200 + dx, 200 + dy]).during).toEqual([move]);
});

it("triggers at 24 pixels while the finger is still down, and only once", () => {
  const { during, lift } = path([100, 100], [110, 100], [123, 100], [124, 100], [180, 100], [180, 20]);
  expect(during).toEqual([null, null, "pounce", null, null]);
  expect(lift).toBeNull();
});

it("catches a flick so fast that no movement is reported before lifting", () => {
  const reader = new SwipeReader();
  reader.down(1, 100, 100);
  expect(reader.up(1, 100, 40)).toBe("leap");
});

it("ignores taps, unknown fingers and cancelled swipes", () => {
  const reader = new SwipeReader();
  reader.down(1, 100, 100);
  expect(reader.up(1, 105, 95)).toBeNull();
  expect(reader.move(2, 300, 300)).toBeNull();
  reader.down(3, 0, 0);
  reader.cancel(3);
  expect(reader.move(3, 90, 0)).toBeNull();
});

it("reads two thumbs separately", () => {
  const reader = new SwipeReader();
  reader.down(1, 0, 0);
  reader.down(2, 500, 200);
  expect(reader.move(2, 500, 150)).toBe("leap");
  expect(reader.move(1, 40, 0)).toBe("pounce");
});
