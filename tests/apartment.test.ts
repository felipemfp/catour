import { describe, expect, it } from "vitest";
import { CAT_WIDTH } from "../src/game/collide";
import { CATCH_RADIUS, CHASE_SPEED, CLOSING, FULL_LEAD } from "../src/game/dot";
import { initialState, step } from "../src/game/sim";
import { apartment, ROOMS, type Furniture } from "../src/levels/apartment";
import { LEVELS } from "../src/shared/levels";
import { score } from "../src/shared/score";
import { play } from "./helpers";
import { playLevel } from "./player";

type Played = ReturnType<typeof playLevel>;
const furniture = apartment.solids as Furniture[];
const seconds = (run: Pick<Played, "end">) => run.end.tick / 120;
const points = (run: Played) => score(Math.round((run.end.tick * 1000) / 120), run.end.dot.catches);
const average = (runs: Played[], of: (run: Played) => number) => runs.reduce((sum, run) => sum + of(run), 0) / runs.length;

const fast = playLevel(apartment, { chases: false, sprintEvery: 3 });
const chasing = playLevel(apartment, { chases: true, sprintEvery: 3 });

/** Players who make every move up to 0.6 metres too early or too late. */
function crowd(chases: boolean): Played[] {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: 12 }, () =>
    playLevel(apartment, { chases, sprintEvery: 2.2 + 1.5 * random(), slack: () => (random() + random() - 1) * 0.6 }));
}
const fastCrowd = crowd(false);
const chasingCrowd = crowd(true);

it("a fast run takes 60 to 90 seconds and never stumbles", () => {
  expect(seconds(fast)).toBeGreaterThan(60);
  expect(seconds(fast)).toBeLessThan(90);
  expect(fast.stumbles).toBe(0);
});

it("a run with no input finishes before the score runs out of time", () => {
  expect(seconds(play(apartment))).toBeLessThan(120);
});

it("forgives imperfect timing: a stumble in fewer than half of the runs", () => {
  expect(average(fastCrowd, (run) => run.stumbles)).toBeLessThan(0.5);
});

describe("speed or catches", () => {
  it("chasing the dot gets at least 2 more catches, but takes longer", () => {
    expect(chasing.end.dot.catches).toBeGreaterThanOrEqual(fast.end.dot.catches + 2);
    expect(seconds(chasing)).toBeGreaterThan(seconds(fast));
  });
  it("the two scores are within 10% of each other", () => {
    expect(Math.abs(points(chasing) - points(fast))).toBeLessThan(0.1 * points(fast));
  });
  it("holds for a crowd: more catches, more time, and neither side always wins", () => {
    expect(average(chasingCrowd, (r) => r.end.dot.catches)).toBeGreaterThan(average(fastCrowd, (r) => r.end.dot.catches) + 1);
    expect(average(chasingCrowd, seconds)).toBeGreaterThan(average(fastCrowd, seconds));
    expect(Math.abs(average(chasingCrowd, points) - average(fastCrowd, points))).toBeLessThan(0.1 * average(fastCrowd, points));
    expect(Math.max(...fastCrowd.map(points))).toBeGreaterThan(average(chasingCrowd, points));
    expect(Math.max(...chasingCrowd.map(points))).toBeGreaterThan(average(fastCrowd, points));
  });
});

describe("the high routes", () => {
  const floorRuns = new Map<number, Played>();
  const floorRun = (sprintEvery: number) => {
    if (!floorRuns.has(sprintEvery)) floorRuns.set(sprintEvery, playLevel(apartment, { chases: false, sprintEvery }));
    return floorRuns.get(sprintEvery)!;
  };
  const faces = furniture.filter((o) => o.look === "coats" || o.look === "cupboard");
  it("there are at least 3", () => expect(faces.length).toBeGreaterThanOrEqual(3));

  it.each(faces.map((o) => o.x))("climbing up at %i metres works, but is slower than the floor", (x) => {
    // A sprint may fall just inside or outside the stretch, so compare over several rhythms.
    const rhythms = [2.2, 2.6, 3, 3.4];
    const reach = (run: Played, to: number) => run.states.find((s) => s.x >= to)!.tick;
    const lost = rhythms.map((sprintEvery) => {
      const climb = playLevel(apartment, { chases: false, climbs: [x], sprintEvery });
      expect(climb.climbed.map((o) => o.x)).toEqual([x]);
      expect(climb.states.filter((s) => s.x > x && s.x < x + 28 && s.y > 1.95).length).toBeGreaterThan(200);
      return reach(climb, x + 32) - reach(floorRun(sprintEvery), x + 32);
    });
    const seconds = lost.reduce((a, b) => a + b, 0) / lost.length / 120;
    expect(seconds).toBeGreaterThan(0.5);
  });

  it("coming down from any of them leaves time to see the next obstacle and leap", () => {
    for (const from of furniture.filter((o) => o.look !== "plant" && o.y + o.h > 1.95 && o.y + o.h < 3)) {
      const end = from.x + from.w;
      for (const speed of [6, 8]) {
        const landing = end + CAT_WIDTH + speed * Math.sqrt((2 * (from.y + from.h)) / 28);
        const next = furniture.find((o) => o.x > end && o.y < 0.3)!;
        expect(next.x - landing, `${next.look} at ${next.x} after ${end}, at ${speed} m/s`).toBeGreaterThan(speed * 0.25);
      }
    }
  });

  it.each(faces.map((o) => o.x))("a player who climbs at %i metres can stay up to the last shelf", (x) => {
    const stayed = [2.2, 2.6, 3, 3.4].filter((sprintEvery) => {
      const { states } = playLevel(apartment, { chases: false, climbs: [x], sprintEvery });
      return states.find((s) => s.x >= x + 22)!.y > 1.95;
    });
    expect(stayed.length).toBeGreaterThanOrEqual(3);
  });

  it("the dot up there can be caught from the shelves, and not by leaping from the floor", () => {
    const high = apartment.dotRoute.filter((p) => p.y > 2);
    expect(high.length).toBe(faces.length * 2);
    const highestLeap = 8.5 ** 2 / (2 * 28) + 0.15;
    for (const p of high) {
      expect(p.y - highestLeap).toBeGreaterThan(CATCH_RADIUS);
      const near = apartment.solids.filter((o) => o.x < p.x + 3 && o.x + o.w > p.x - 3);
      expect(near.some((o) => Math.abs(o.y + o.h + 0.15 - p.y) < CATCH_RADIUS - 0.1), `dot at ${p.x}`).toBe(true);
    }
  });
});

it("the dot's line covers the whole level from left to right", () => {
  const xs = apartment.dotRoute.map((p) => p.x);
  expect(xs[0]).toBe(0);
  expect(xs.at(-1)).toBe(apartment.length);
  expect(xs).toEqual([...xs].sort((a, b) => a - b));
});

it("every room after the first starts at a wall with a cat flap", () => {
  const walls = furniture.filter((o) => o.look === "wall").map((o) => o.x);
  expect(walls).toEqual(ROOMS.slice(1).map((room) => room.from));
});

it("the level rules allow every one of these runs", () => {
  const rules = LEVELS.find((l) => l.id === apartment.id)!;
  const metresPerCatch = ((FULL_LEAD - CATCH_RADIUS) / CLOSING) * CHASE_SPEED;
  expect(rules.maxCatches).toBe(Math.floor(apartment.length / metresPerCatch));
  // The fastest run a search could find takes 52.6 seconds.
  expect(rules.minTimeMs).toBeLessThan(52_000);
  for (const run of [fast, chasing, ...fastCrowd, ...chasingCrowd]) {
    expect(seconds(run) * 1000).toBeGreaterThan(rules.minTimeMs);
    expect(run.end.dot.catches).toBeLessThanOrEqual(rules.maxCatches);
  }
});

it("somebody who takes half a second to react gets over everything purple by holding on, then leaping", () => {
  const purple = furniture.filter((o) => o.clingable);
  expect(purple.length).toBeGreaterThan(2);
  for (const { x, look } of purple) {
    // From further or nearer than this, the cat passes under the coats instead, which hang a metre up.
    for (let distance = 0.6; distance <= 2.85; distance += 0.2) {
      let s = { ...initialState(), x: x - 8, vx: 6 };
      let leapt = false;
      while (s.x < x + 2 && s.tick < 2400) {
        const near: boolean = !leapt && s.x + 0.6 > x - distance;
        const ready = leapt && s.phaseTicks === 60;
        s = step(s, near ? ["leap"] : ready && s.phase === "wall" ? ["claw"] : ready && s.phase === "cling" ? ["leap"] : [], apartment);
        leapt ||= near;
        expect(s.phase, `${look} at ${x}, leaping ${distance.toFixed(1)} m before it`).not.toBe("stumble");
      }
      expect(s.y, `${look} at ${x}`).toBeGreaterThan(1.6);
    }
  }
});
