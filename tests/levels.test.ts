import { describe, expect, it } from "vitest";
import { CATCH_RADIUS, CHASE_SPEED, CLOSING, FULL_LEAD } from "../src/game/dot";
import { height, overlapsSolid } from "../src/game/collide";
import { initialState, step } from "../src/game/sim";
import type { Level, Move } from "../src/game/types";
import { CHOICES, offered } from "../src/levels";
import { neighbour } from "../src/levels/neighbour";
import { rooftops } from "../src/levels/rooftops";
import { shop } from "../src/levels/shop";
import { stairwell } from "../src/levels/stairwell";
import { LEVELS } from "../src/shared/levels";
import { score } from "../src/shared/score";
import { play } from "./helpers";
import { playLevel } from "./player";
import { centre, replay, search, type Recorded } from "./search";

/** The apartment has its own tests. */
const BOXES: [string, Level][] = [rooftops, stairwell, shop, neighbour].map((level) => [level.id, level]);

function randomly(seed: number) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const runs = new Map<string, Recorded[]>();
/** A very good run. A chaser gives up some time for each catch. */
function best(level: Level, chases: boolean): Recorded[] {
  const key = `${level.id} ${chases}`;
  if (!runs.has(key)) runs.set(key, search(level, chases ? 100 : 0, 200));
  return runs.get(key)!;
}
const points = (run: { seconds: number; end: { dot: { catches: number } } }) => score(Math.round(run.seconds * 1000), run.end.dot.catches);

it("every level has its own id and name, and the server knows it", () => {
  expect(new Set(CHOICES.map((c) => c.level.id)).size).toBe(CHOICES.length);
  expect(new Set(CHOICES.map((c) => c.name)).size).toBe(CHOICES.length);
  for (const { level } of CHOICES) expect(LEVELS.map((rules) => rules.id)).toContain(level.id);
});

it("the live site offers only the levels that are drawn, any other address all of them", () => {
  for (const live of ["catour.felipemfp.dev", "catour.onde-passa.workers.dev"]) {
    expect(offered(live).every((c) => c.drawn), live).toBe(true);
    expect(offered(live).map((c) => c.name)).toContain("Apartment");
  }
  for (const other of ["localhost", "192.168.0.7", "21f8d29d-catour.onde-passa.workers.dev"]) expect(offered(other), other).toEqual(CHOICES);
});

describe.each(BOXES)("%s", (id, level) => {
  it("a very good run takes 50 to 90 seconds, and doing nothing less than 120", () => {
    const { seconds } = replay(level, best(level, false));
    expect(seconds).toBeGreaterThan(50);
    expect(seconds).toBeLessThan(90);
    expect(play(level).end.tick / 120).toBeLessThan(120);
  });
  it("chasing the dot gets at least 2 more catches, and takes longer", () => {
    const [fast, chasing] = [replay(level, best(level, false)), replay(level, best(level, true))];
    expect(chasing.end.dot.catches).toBeGreaterThanOrEqual(fast.end.dot.catches + 2);
    expect(chasing.seconds).toBeGreaterThan(fast.seconds);
  });
  it("neither way is worth over 10% more", () => {
    const [fast, chasing] = [points(replay(level, best(level, false))), points(replay(level, best(level, true)))];
    expect(Math.abs(chasing - fast) / fast).toBeLessThan(0.1);
  });
  it("the server accepts these runs, and nothing much faster", () => {
    const rules = LEVELS.find((l) => l.id === id)!;
    const metresPerCatch = ((FULL_LEAD - CATCH_RADIUS) / CLOSING) * CHASE_SPEED;
    expect(rules.maxCatches).toBe(Math.floor(level.length / metresPerCatch));
    for (const chases of [false, true]) {
      const { seconds, end } = replay(level, best(level, chases));
      expect(seconds * 1000).toBeGreaterThan(rules.minTimeMs * 1.05);
      expect(seconds * 1000).toBeLessThan(rules.minTimeMs * 1.35);
      expect(end.dot.catches).toBeLessThanOrEqual(rules.maxCatches);
    }
  });
  it("no way of pressing keys traps the cat or puts it inside something", () => {
    const random = randomly(9);
    const moves: Move[] = ["leap", "slip", "pounce", "claw"];
    for (let run = 0; run < 12; run++) {
      const often = 0.01 + 0.07 * random();
      let s = initialState();
      while (s.phase !== "finished") {
        if (s.tick > 200 * 120) expect.fail(`stuck at x=${s.x.toFixed(1)} in ${s.phase}`);
        s = step(s, random() < often ? [moves[Math.floor(random() * 4)]!] : [], level);
        if (s.tick % 3 === 0) expect(overlapsSolid(s.x, s.y, height(s.phase), level.solids), `at ${s.x}`).toBe(false);
      }
    }
  });
  it("the dot's line covers the whole level from left to right", () => {
    const xs = level.dotRoute.map((p) => p.x);
    expect(xs[0]).toBe(0);
    expect(xs.at(-1)).toBeGreaterThanOrEqual(level.length);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
  });
});

it.each(BOXES.filter(([, level]) => !level.vacuums))("%s forgives moves up to 0.3 metres off", (_, level) => {
  const random = randomly(7);
  const crowd = Array.from({ length: 10 }, () =>
    playLevel(level, { chases: false, sprintEvery: 2.2 + 1.5 * random(), slack: () => (random() + random() - 1) * 0.3 }));
  expect(crowd.reduce((sum, run) => sum + run.stumbles, 0) / crowd.length).toBeLessThan(1);
});

describe("rooftops", () => {
  const roofs = rooftops.solids.filter((o) => o.y === 0 && o.h === 1.9 && o.w > 8);
  const gaps = roofs.slice(1).map((to, i) => ({ from: roofs[i]!, to, wide: to.x - roofs[i]!.x - roofs[i]!.w }))
    .filter((g) => g.wide < 8);
  /** From how many metres before the edge a leap gets across. */
  const takeOffs = ({ from, to }: (typeof gaps)[number], sprints: boolean) => {
    const edge = from.x + from.w;
    let works = 0;
    for (let before = 0; before < 2; before += 0.1) {
      let s = { ...initialState(), x: edge - 5, y: 1.9, vx: 6 };
      let sprinted = false;
      let leapt = false;
      while (s.x < to.x + 0.5 && s.y >= 1.9 && s.tick < 600) {
        const leaps: boolean = !leapt && s.x + 0.5 >= edge - before;
        const pounces: boolean = sprints && !sprinted && s.x + 0.5 >= edge - 2.5;
        s = step(s, leaps ? ["leap"] : pounces ? ["pounce"] : [], rooftops);
        leapt ||= leaps;
        sprinted ||= pounces;
      }
      if (s.y >= 1.9 && s.x >= to.x + 0.5) works += 0.1;
    }
    return works;
  };
  const wide = gaps.filter((g) => takeOffs(g, false) === 0);
  it("has at least 4 gaps between roofs that only a sprinting leap crosses, with room for error", () => {
    expect(wide.length).toBeGreaterThanOrEqual(4);
    for (const gap of wide) expect(takeOffs(gap, true), `gap at ${gap.to.x}`).toBeGreaterThanOrEqual(1);
  });
  it("has at least 2 more of them on the washing lines", () => {
    const planks = rooftops.solids.filter((o) => o.h === 0.1);
    expect(planks.slice(1).filter((o, i) => { const gap = o.x - planks[i]!.x - planks[i]!.w; return gap > 5 && gap < 7; }).length).toBeGreaterThanOrEqual(2);
  });
  it("falling into one costs time, but the cat runs on", () => {
    for (const { from, to } of wide) {
      const time = (cues: Move[]) => {
        let s = { ...initialState(), x: from.x + from.w - 5, y: 1.9, vx: 6 };
        while (s.x < to.x + 4 && s.tick < 2400) {
          const front = s.x + 0.5 - from.x - from.w;
          const due = cues[0] && (cues.length === 2 ? front >= -2.5 : front >= -0.5);
          s = step(s, due ? [cues.shift()!] : [], rooftops);
        }
        return s.tick;
      };
      expect(time([]) - time(["pounce", "leap"])).toBeGreaterThan(60);
      expect(time([])).toBeLessThan(5 * 120);
    }
  });
});

describe("stairwell", () => {
  it("ends at least 12 metres up", () => expect(replay(stairwell, best(stairwell, false)).end.y).toBeGreaterThan(12));
  it("has at least 5 walls that no leap alone gets over", () => {
    const floors = stairwell.solids.filter((o) => o.y === 0 && !o.clingable).sort((a, b) => a.x - b.x);
    expect(floors.slice(1).filter((o, i) => o.h - floors[i]!.h > 1.45).length).toBeGreaterThanOrEqual(5);
  });
  it("the dot's line stays above the floor the cat runs on", () => {
    for (const p of stairwell.dotRoute) {
      const floor = Math.max(0, ...stairwell.solids.filter((o) => o.y === 0 && !o.clingable && o.x < p.x && o.x + o.w > p.x).map((o) => o.h));
      expect(p.y - floor, `at ${p.x}`).toBeGreaterThan(0.1);
      expect(p.y - floor, `at ${p.x}`).toBeLessThan(3.2);
    }
  });
});

it("the shop has at least 12 things to slip under, and 5 leaps soon after one", () => {
  const under = shop.solids.filter((o) => o.y === 0.2);
  expect(under.length).toBeGreaterThanOrEqual(12);
  const soon = under.filter((o) => shop.solids.some((next) => next.y === 0 && next.x - o.x - o.w > 0 && next.x - o.x - o.w < 6));
  expect(soon.length).toBeGreaterThanOrEqual(5);
});

describe("next door", () => {
  const good = replay(neighbour, best(neighbour, false));
  it("has at least 3 rides, and a good run stays on them", () => {
    expect(neighbour.vacuums!.length).toBeGreaterThanOrEqual(3);
    for (const { x, to } of neighbour.vacuums!) {
      const riding = good.states.filter((s) => s.x > x && s.x < to && s.vx > 8.9).length;
      expect(riding / good.states.filter((s) => s.x > x && s.x < to).length, `the ride from ${x}`).toBeGreaterThan(0.85);
    }
  });
  it("nothing hangs where a vacuum waits or stops, which could trap the cat", () => {
    for (const { x, w, to } of neighbour.vacuums!) for (const place of [x, to]) {
      expect(neighbour.solids.filter((o) => o.x < place + w + 1 && o.x + o.w > place - 1)).toEqual([]);
    }
  });
  it("riding beats the best run on the floor by more than a second", () => {
    const onFoot = { ...neighbour, vacuums: [] };
    expect(replay(onFoot, search(onFoot, 0, 60)).seconds - good.seconds).toBeGreaterThan(1);
  });
  it("nothing on the way bothers a cat that runs along the floor instead", () => {
    const onFoot = { ...neighbour, vacuums: [] };
    for (const { x, to } of neighbour.vacuums!) {
      let s = { ...initialState(), x, vx: 6 };
      while (s.x < to) {
        s = step(s, [], onFoot);
        expect(s.phase, `at ${s.x}`).toBe("run");
      }
    }
  });
  it("forgives moves up to 0.3 metres off, by a player who looks again after a mistake", () => {
    const random = randomly(7);
    const middle = centre(neighbour, best(neighbour, false));
    const crowd = Array.from({ length: 12 }, () =>
      replay(neighbour, middle, () => (random() + random() - 1) * 0.3, (s) => search(neighbour, 0, 8, s)));
    expect(crowd.reduce((sum, run) => sum + run.stumbles, 0) / crowd.length).toBeLessThan(5);
    expect(Math.abs(points(good) - crowd.reduce((sum, run) => sum + points(run), 0) / crowd.length)).toBeLessThan(0.2 * points(good));
  });
});
