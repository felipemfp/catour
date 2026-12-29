import { describe, expect, it } from "vitest";
import { advanceDot, dotPosition, FULL_LEAD } from "../src/game/dot";
import { initialState, step } from "../src/game/sim";
import { CHOICES } from "../src/levels";
import { graybox } from "../src/levels/graybox";
import { training } from "../src/levels/training";
import type { Level } from "../src/game/types";

const withRoute = (y: number, length = 1000): Level => ({
  id: "test", length, solids: [], dotRoute: [{ x: 0, y }, { x: length, y }],
});
const floor = withRoute(0.15);
const second = (lead: number, vx: number) => {
  let dot = { lead, catches: 0 };
  for (let i = 0; i < 120; i++) dot = advanceDot(dot, 100, 0.15, vx, floor);
  return dot.lead;
};

describe("the lead", () => {
  it("starts at 12 metres", () => expect(initialState().dot).toEqual({ lead: 12, catches: 0 }));
  it("shrinks by 2 metres per second at 5.4 metres per second or faster", () => {
    expect(second(10, 5.4)).toBeCloseTo(8);
    expect(second(10, 11)).toBeCloseTo(8);
  });
  it("grows by 4 metres per second below that", () => {
    expect(second(5, 5.39)).toBeCloseTo(9);
    expect(second(5, 0)).toBeCloseTo(9);
    expect(second(5, -3)).toBeCloseTo(9);
  });
  it("never exceeds 12 metres", () => expect(second(11, 1)).toBe(12));
});

describe("reaching the dot", () => {
  const reach = (offset: number) => {
    let dot = { lead: 1, catches: 0 };
    for (let i = 0; i < 70 && dot.lead <= 1; i++) dot = advanceDot(dot, 100, 0.15 + offset, 6, floor);
    return dot;
  };
  it.each([0, 0.59, -0.59])("catches it from %f metres above, and it escapes to 12 metres", (offset) => {
    expect(reach(offset)).toEqual({ lead: 12, catches: 1 });
  });
  it.each([0.61, -0.61, 2])("misses it from %f metres above, and it escapes to 12 metres", (offset) => {
    expect(reach(offset)).toEqual({ lead: 12, catches: 0 });
  });
});

it("reaches equally far in every direction, not further in the corners", () => {
  expect(advanceDot({ lead: 0.5, catches: 0 }, 100, 0.65, 6, floor).catches).toBe(0);
  expect(advanceDot({ lead: 0.5, catches: 0 }, 100, 0.35, 6, floor).catches).toBe(1);
});

it("is measured from the middle of the cat's box, which is lower while slipping", () => {
  const catches = (phase: "run" | "slip", y: number) =>
    step({ ...initialState(), x: 50, vx: 6, phase, dot: { lead: 0.05, catches: 0 } }, [], withRoute(y)).dot.catches;
  expect(catches("run", 0.74)).toBe(1);
  expect(catches("slip", 0.74)).toBe(0);
  const lead = (x: number) => step({ ...initialState(), x: 50, vx: 6, dot: { lead: x, catches: 0 } }, [], floor).dot.catches;
  expect(lead(0.7)).toBe(0);
  const short = { ...floor, length: 60, dotRoute: [{ x: 0, y: 5 }, { x: 50.6, y: 5 }, { x: 50.6, y: 0.15 }, { x: 60, y: 0.15 }] };
  // The dot is at x = 50 + 0.05 + half a cat + 0.4, where the route is already low.
  expect(step({ ...initialState(), x: 50, vx: 6, dot: { lead: 0.4167, catches: 0 } }, [], short).dot.catches).toBe(1);
});

it("a run along the dot's line catches it once per touch, about every 6 seconds", () => {
  let state = initialState();
  const at: number[] = [];
  while (state.tick < 20 * 120) {
    const next = step(state, [], floor);
    if (next.dot.catches > state.dot.catches) at.push(next.tick / 120);
    state = next;
  }
  expect(state.dot.catches).toBe(3);
  expect(at[1]! - at[0]!).toBeCloseTo(5.7, 1);
});

it("does not change the state it was given", () => {
  const before = initialState();
  step(before, [], floor);
  expect(before.dot).toEqual({ lead: 12, catches: 0 });
});

describe("the end of the level", () => {
  const short = withRoute(0.15, 50);
  it("hides the dot once it is past the end", () => {
    expect(dotPosition(5, 45, short)).toEqual({ x: 50, y: 0.15 });
    expect(dotPosition(5.01, 45, short)).toBeNull();
  });
  it("allows no catch there", () => {
    expect(advanceDot({ lead: 0.5, catches: 2 }, 49.9, 0.15, 6, short).catches).toBe(2);
  });
  it("a whole run never catches a dot past the end", () => {
    let state = initialState();
    while (state.phase !== "finished") {
      const next = step(state, [], short);
      if (next.dot.catches > state.dot.catches) expect(next.x).toBeLessThan(short.length);
      state = next;
    }
    expect(state.dot.catches).toBe(1);
  });
});

it("follows the route between its points", () => {
  const slope: Level = { ...floor, dotRoute: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 2 }, { x: 1000, y: 2 }] };
  expect(dotPosition(5, 0, slope)).toEqual({ x: 5, y: 0 });
  expect(dotPosition(5, 10, slope)).toEqual({ x: 15, y: 1 });
  expect(dotPosition(FULL_LEAD, 500, slope)?.y).toBe(2);
});

it("a level without a route has no dot", () => {
  const none: Level = { ...floor, dotRoute: [] };
  expect(dotPosition(5, 0, none)).toBeNull();
  expect(advanceDot({ lead: 0.1, catches: 0 }, 100, 0.15, 6, none).catches).toBe(0);
});

it("does not exist before its route begins", () => {
  const late: Level = { id: "test", length: 100, solids: [], dotRoute: [{ x: 50, y: 0.15 }, { x: 100, y: 0.15 }] };
  expect([dotPosition(9, 40, late), dotPosition(11, 40, late)?.x]).toEqual([null, 51]);
  expect(advanceDot({ lead: 0.5, catches: 0 }, 20, 0.15, 6, late).catches).toBe(0);
});

describe("the dot never goes inside anything", () => {
  const along = (solids: Level["solids"], y = 0.15): Level => ({ ...floor, solids, dotRoute: [{ x: 0, y }, { x: 1000, y }] });
  const height = (level: Level, x = 50) => dotPosition(1, x - 1, level)!.y;

  it("goes over what stands on the floor, however tall", () => {
    expect(height(along([{ x: 49, y: 0, w: 2, h: 0.4 }]))).toBeCloseTo(0.55);
    expect(height(along([{ x: 49, y: 0, w: 2, h: 1.9 }]))).toBeCloseTo(2.05);
  });
  it("goes over or under what hangs, whichever is nearer", () => {
    const rack = { x: 49, y: 0.42, w: 2, h: 2.4 };
    expect(height(along([rack], 1.5))).toBeCloseTo(0.32);
    expect(height(along([rack], 2.5))).toBeCloseTo(2.97);
  });
  it("keeps its line below a rack that it already fits under", () => {
    expect(height(along([{ x: 49, y: 0.2, w: 2, h: 1.75 }]))).toBe(0.15);
  });
  it("does not leave one thing only to end up in another", () => {
    // A crate on a roof, below a tank: over the crate is inside the tank, so it goes over both.
    expect(height(along([{ x: 0, y: 0, w: 100, h: 1.9 }, { x: 49, y: 1.9, w: 2, h: 0.5 }, { x: 49, y: 2.5, w: 2, h: 0.6 }], 2.1))).toBeCloseTo(3.25);
  });
  it("goes over a vacuum that waits", () => {
    const level = { ...along([]), vacuums: [{ x: 49, y: 0, w: 1.8, h: 0.22, to: 90 }] };
    expect(height(level)).toBeCloseTo(0.37);
    expect(height(level, 70)).toBe(0.15);
  });
  it("is caught where it is seen", () => {
    const level = along([{ x: 49, y: 0, w: 4, h: 0.8 }]);
    expect(advanceDot({ lead: 0.3, catches: 0 }, 50, 0.95, 6, level).catches).toBe(1);
    expect(advanceDot({ lead: 0.3, catches: 0 }, 50, 0.15, 6, level).catches).toBe(0);
  });

  it.each([...CHOICES.map((c) => c.level), training, graybox].map((level) => [level.id, level] as const))("%s", (_, level) => {
    for (let x = level.dotRoute[0]?.x ?? 0; x <= level.length; x += 0.02) {
      const at = dotPosition(0, x, level);
      if (!at) continue;
      const inside = [...level.solids, ...level.vacuums ?? []].filter((o) => x > o.x && x < o.x + o.w && at.y > o.y && at.y < o.y + o.h);
      expect(inside, `${at.y.toFixed(2)} high at ${x.toFixed(2)}`).toEqual([]);
    }
  });
});
