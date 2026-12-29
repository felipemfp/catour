import { describe, expect, it } from "vitest";
import { step, initialState, VACUUM_SPEED, vacuumsNow } from "../src/game/sim";
import { CAT_WIDTH } from "../src/game/collide";
import type { Level, Move, SimState, Solid } from "../src/game/types";

const HOME = 10;
const END = 60;
const TOP = 0.22;
const flat = (...solids: Solid[]): Level =>
  ({ id: "test", length: 100, solids, dotRoute: [], vacuums: [{ x: HOME, y: 0, w: 1.4, h: TOP, to: END }] });

/** Leaps onto the vacuum, then makes each move once the cat reaches its x. */
function ride(level: Level, ...cues: [x: number, move: Move][]): SimState[] {
  let s = initialState();
  const left: [number, Move][] = [[7.2, "leap"], ...cues];
  const states = [s];
  while (s.phase !== "finished") {
    if (s.tick > 60 * 120) throw new Error(`stuck at ${s.x} in ${s.phase}`);
    s = step(s, left[0] && s.x >= left[0][0] ? [left.shift()![1]] : [], level);
    states.push(s);
  }
  return states;
}
const at = (states: SimState[], x: number) => states.find((s) => s.x >= x)!;
const stumbles = (states: SimState[]) => states.filter((s, i) => s.phase === "stumble" && states[i - 1]!.phase !== "stumble").length;

describe("a robot vacuum", () => {
  it("waits for the cat, however long that takes", () => {
    let s = initialState();
    for (let i = 0; i < 40; i++) s = step(s, ["claw"], flat());
    expect(s.vacuum).toBeNull();
  });
  it("drives off when the cat lands on it, with the cat on top", () => {
    const riding = ride(flat()).filter((s) => s.phase === "ride");
    expect(riding.length).toBeGreaterThan(400);
    for (const s of riding) expect([s.y, s.vx]).toEqual([TOP, VACUUM_SPEED]);
  });
  it("the cat moves to its middle, wherever it got on, and sits still there", () => {
    let behind = initialState();
    while (behind.phase !== "ride") behind = step(behind, [], flat());
    expect(behind.x - behind.vacuum!.x).toBeLessThan(-0.3);
    for (const start of [behind, ride(flat()).find((s) => s.phase === "ride")!]) {
      let s = start;
      for (let i = 0; i < 60; i++) s = step(s, [], flat());
      for (let i = 0; i < 60; i++) {
        expect(s.x + CAT_WIDTH / 2 - s.vacuum!.x).toBeCloseTo(0.7, 5);
        s = step(s, [], flat());
      }
    }
  });
  it("is faster than running", () => {
    expect(at(ride(flat()), END).tick).toBeLessThan(at(ride({ ...flat(), vacuums: [] }), END).tick - 120);
  });
  it("a leap that comes too late to land on it still gets the cat on", () => {
    for (let from = HOME - 5; from < HOME - 0.5; from += 0.05) {
      let s: SimState = { ...initialState(), x: from, vx: 6 };
      s = step(s, ["leap"], flat());
      while (s.x < HOME + 5) {
        s = step(s, [], flat());
        expect(s.phase, `leaping at ${from.toFixed(2)}`).not.toMatch(/wall|stumble/);
      }
    }
  });
  it("does not lift a cat that comes back against it from a wall", () => {
    const level: Level = { ...flat({ x: 12.33, y: 0, w: 1, h: 3 }) };
    let s: SimState = { ...initialState(), x: 11.45, y: 0.2, vx: -3, vy: 0, phase: "air", kicked: true };
    for (let i = 0; i < 12; i++) {
      s = step(s, [], level);
      expect(s.y).toBeLessThan(TOP);
    }
  });
  it("stops at its end, where the cat runs on without a stumble", () => {
    const states = ride(flat());
    expect(stumbles(states)).toBe(0);
    expect(states.at(-1)!.vacuum!.x).toBe(END);
    expect(at(states, END + 5).phase).toMatch(/run|air/);
  });
  it("is low enough to step onto at a run", () => {
    const states = [initialState()];
    while (states.at(-1)!.x < END + 5) states.push(step(states.at(-1)!, [], flat()));
    expect(at(states, 20).phase).toBe("ride");
    expect(stumbles(states)).toBe(0);
  });

  const bar = { x: 35, y: 0.35, w: 0.5, h: 0.45 };
  const beam = { x: 35, y: 0.45, w: 1, h: 9 };
  it("a leap over a bar comes down on it again", () => {
    const states = ride(flat(bar), [32.5, "leap"]);
    expect(stumbles(states)).toBe(0);
    expect(at(states, 45).phase).toBe("ride");
    expect(Math.max(...states.filter((s) => s.x > 33 && s.x < 38).map((s) => s.y))).toBeGreaterThan(1);
  });
  it("Slip ducks under a beam without getting off", () => {
    const states = ride(flat(beam), [33.5, "slip"]);
    expect(stumbles(states)).toBe(0);
    expect(at(states, 35.5).phase).toBe("duck");
    expect(at(states, 45).phase).toBe("ride");
  });
  it("the cat stays down for as long as something is above it", () => {
    const states = ride(flat({ ...beam, w: 12 }), [33.5, "slip"]);
    expect(stumbles(states)).toBe(0);
    expect(at(states, 46).phase).toBe("duck");
  });
  it("does not stand up right in front of the next beam", () => {
    const states = ride(flat(beam, { ...beam, x: 38.2 }), [33.5, "slip"]);
    expect(stumbles(states)).toBe(0);
  });
  it.each([["bar", bar], ["beam", beam]])("a %s knocks the cat off; the vacuum drives on and the cat runs after it", (_, o) => {
    const states = ride(flat(o));
    expect(stumbles(states)).toBe(1);
    expect(at(states, 45).phase).toBe("run");
    expect(at(states, 45).y).toBe(0);
    expect(states.at(-1)!.vacuum!.x).toBe(END);
    // Where it stopped it is only a step, and gives no push.
    expect(states.filter((s) => s.x > END - 1 && s.vx > 6.01)).toEqual([]);
  });
  it("sprinting and braking do nothing on it", () => {
    const states = ride(flat(), [20, "pounce"], [30, "claw"]);
    expect(states.filter((s) => s.x > 15 && s.x < 55).every((s) => s.phase === "ride")).toBe(true);
  });
  it("never traps the cat or pushes it into anything, whatever is pressed", () => {
    let seed = 3;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const level = flat(bar, { ...beam, x: 42 }, { x: 50, y: 0, w: 0.6, h: 0.1 });
    for (let run = 0; run < 150; run++) {
      let s = initialState();
      while (s.phase !== "finished") {
        if (s.tick > 60 * 120) expect.fail(`run ${run} stuck at ${s.x} in ${s.phase}`);
        s = step(s, random() < 0.06 ? [(["leap", "slip", "pounce", "claw"] as const)[Math.floor(random() * 4)]!] : [], level);
        if (s.y < 0) expect.fail(`run ${run} is in the floor at ${s.x}`); // expect() itself is slow here
      }
    }
  });
  it("a new run starts with the vacuum back at its place", () => expect(initialState().vacuum).toBeNull());
  it("a second one starts from its own place, and the first stays where it stopped", () => {
    const level: Level = { ...flat(), length: 140, vacuums: [{ x: 10, y: 0, w: 1.4, h: TOP, to: 40 }, { x: 70, y: 0, w: 1.4, h: TOP, to: 120 }] };
    const states = ride(level, [67.4, "leap"]);
    expect(at(states, 90)).toMatchObject({ phase: "ride", vacuum: { at: 1 } });
    expect(vacuumsNow(at(states, 90), level).map((o) => o.x)).toEqual([40, at(states, 90).vacuum!.x]);
    expect(stumbles(states)).toBe(0);
  });
});
