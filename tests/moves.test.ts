import { describe, expect, it } from "vitest";
import { initialState, step } from "../src/game/sim";
import type { Level, Move, Phase, SimState, Solid } from "../src/game/types";
import { level, play } from "./helpers";

const low: Solid = { x: 10, y: 0, w: 0.6, h: 0.4 };
const tall: Solid = { x: 10, y: 0, w: 1, h: 3 };
const gap: Solid = { x: 10, y: 0.2, w: 2, h: 1 };
const curtain: Solid = { ...tall, clingable: true };
const open = level(1000);

/** Steps until `done`, making no moves. */
function until(lvl: Level, state: SimState, done: (s: SimState) => boolean): SimState {
  for (let i = 0; i < 2000; i++) {
    if (done(state)) return state;
    state = step(state, [], lvl);
  }
  throw new Error(`never happened; phase ${state.phase} at x=${state.x}`);
}
const inPhase = (phase: Phase) => (s: SimState) => s.phase === phase;
const wait = (lvl: Level, s: SimState, ticks: number) => until(lvl, s, (n) => n.tick >= s.tick + ticks);
const running = (lvl = open) => until(lvl, initialState(), (s) => s.x >= 5);
/** Runs at `lvl`'s wall at x = 10 and leaps late enough to hit it in the air. */
const atWall = (lvl: Level) =>
  until(lvl, step(until(lvl, initialState(), (s) => s.x >= 8.4), ["leap"], lvl), inPhase("wall"));

describe("leap and slip", () => {
  it("leaping a low block and slipping under a gap beat doing nothing", () => {
    expect(play(level(20, low), [{ x: 8.5, move: "leap" }]).end.tick).toBeLessThan(play(level(20, low)).end.tick - 40);
    expect(play(level(20, gap), [{ x: 9, move: "slip" }]).end.tick).toBeLessThan(play(level(20, gap)).end.tick - 40);
  });

  it("a slip lasts until there is room to stand", () => {
    const long = level(30, { ...gap, w: 6 });
    expect(play(long, [{ x: 9, move: "slip" }]).phases).toEqual(["run", "slip", "run", "finished"]);
  });

  it("slip in the air drops faster", () => {
    const up = wait(open, step(running(), ["leap"], open), 25);
    const plain = until(open, up, inPhase("run"));
    const dropped = until(open, step(up, ["slip"], open), inPhase("run"));
    expect(dropped.tick).toBeLessThan(plain.tick - 10);
  });

  it("still allows a leap just after running off an edge, but not later", () => {
    const ledge = level(100, { x: 0, y: 0, w: 8, h: 2 });
    const off = until(ledge, { ...initialState(), y: 2 }, inPhase("air"));
    expect(step(wait(ledge, off, 5), ["leap"], ledge).vy).toBeGreaterThan(5);
    expect(step(wait(ledge, off, 15), ["leap"], ledge).vy).toBeLessThan(0);
  });
});

describe("blocked moves", () => {
  const landing = until(open, step(running(), ["leap"], open), inPhase("run")).tick;
  const leapBeforeLanding = (ticks: number) => {
    let s = until(open, step(running(), ["leap"], open), (n) => n.tick === landing - ticks);
    s = step(s, ["leap"], open);
    return wait(open, s, ticks + 6).phase;
  };
  it("run if allowed within 100 ms", () => expect(leapBeforeLanding(11)).toBe("air"));
  it("are dropped at 150 ms", () => expect(leapBeforeLanding(18)).toBe("run"));

  it("a newer blocked move replaces the older one", () => {
    let s = until(open, step(running(), ["leap"], open), (n) => n.tick === landing - 8);
    s = step(step(s, ["leap"], open), ["claw"], open);
    expect(wait(open, s, 12).phase).toBe("brake");
  });
});

describe("bad landing", () => {
  it("goes through wall, twist, stumble and scramble in that order", () => {
    const { phases } = play(level(20, tall), [{ x: 8.4, move: "leap" }]);
    expect(phases.slice(0, 6)).toEqual(["run", "air", "wall", "twist", "stumble", "scramble"]);
  });
  it("the cat holds still for 150 ms at the wall", () => {
    const s = atWall(level(20, tall));
    const later = wait(level(20, tall), s, 17);
    expect([later.phase, later.x, later.y]).toEqual(["wall", s.x, s.y]);
    expect(wait(level(20, tall), s, 19).phase).toBe("twist");
  });
  it("slipping off the wall in time avoids the twist", () => {
    const lvl = level(20, tall);
    const { phases } = play(lvl, [{ x: 8.4, move: "leap" }, { x: 9, move: "slip", phase: "wall" }]);
    expect(phases).not.toContain("twist");
  });
});

describe("pounce", () => {
  const speeds = (lvl: Level, from: SimState, to: Phase) => {
    const out: number[] = [];
    until(lvl, from, (s) => (out.push(s.vx), s.phase === to));
    return out;
  };
  /** How far the cat travels in the air when it leaps `after` steps into a pounce. */
  const jump = (after: number) => {
    const up = step(wait(open, step(running(), ["pounce"], open), after), ["leap"], open);
    expect(up.phase).toBe("air");
    return until(open, up, inPhase("run")).x - up.x;
  };
  const plainJump = () => {
    const up = step(running(), ["leap"], open);
    return until(open, up, inPhase("run")).x - up.x;
  };

  it("covers more ground than running, and its speed fades instead of vanishing", () => {
    const from = running();
    const pounced = until(open, step(from, ["pounce"], open), inPhase("run"));
    const ran = wait(open, from, pounced.tick - from.tick);
    expect(pounced.x - from.x).toBeGreaterThan((ran.x - from.x) * 1.5);
    expect(pounced.vx).toBeGreaterThan(10);
    expect(wait(open, pounced, 80).vx).toBe(6);
  });
  it("does nothing in the air", () => {
    const up = wait(open, step(running(), ["leap"], open), 25);
    const s = step(up, ["pounce"], open);
    expect(s.phase).toBe("air");
    expect(s.vx).toBe(up.vx);
    expect(until(open, s, inPhase("run")).tick).toBe(until(open, up, inPhase("run")).tick);
  });
  it("starts on touchdown when made just before landing", () => {
    const land = until(open, step(running(), ["leap"], open), inPhase("run")).tick;
    const nearly = until(open, step(running(), ["leap"], open), (s) => s.tick === land - 6);
    expect(until(open, step(nearly, ["pounce"], open), inPhase("pounce")).tick).toBeLessThan(land + 3);
  });
  it("makes the next leap longer, and more so with a run-up", () => {
    expect(jump(2)).toBeGreaterThan(plainJump());
    expect(jump(6)).toBeGreaterThan(jump(2) + 0.5);
    expect(jump(12)).toBeGreaterThan(jump(6) + 0.5);
    expect(jump(12)).toBeGreaterThan(plainJump() * 1.6);
  });
  it.each<Move>(["slip", "claw"])("blocks %s until it ends", (move) => {
    const s = step(step(running(), ["pounce"], open), [move], open);
    expect(s.phase).toBe("pounce");
    expect(wait(open, s, 5).phase).toBe("pounce");
  });
  it("cannot be repeated without a rest", () => {
    const once = until(open, step(running(), ["pounce"], open), inPhase("run"));
    expect(wait(open, step(once, ["pounce"], open), 20).phase).toBe("run");
    expect(step(wait(open, once, 95), ["pounce"], open).phase).toBe("pounce");
  });
  it("falls when it carries the cat off an edge", () => {
    const ledge = level(100, { x: 0, y: 0, w: 8, h: 2 });
    const start = until(ledge, { ...initialState(), y: 2 }, (s) => s.x >= 7);
    const off = until(ledge, step(start, ["pounce"], ledge), inPhase("air"));
    expect(wait(ledge, off, 20).y).toBeLessThan(1.8);
  });
  it("hopping cannot keep the extra speed", () => {
    let s = wait(open, step(running(), ["pounce"], open), 15);
    const takeOffs: number[] = [];
    for (let i = 0; i < 5; i++) {
      s = step(s, ["leap"], open);
      takeOffs.push(s.vx);
      s = until(open, s, inPhase("run"));
    }
    expect(takeOffs[1]).toBeLessThan(9);
    expect(takeOffs[4]).toBeLessThan(6.5);
  });
  it("never speeds the cat up in the air, whatever is pressed", () => {
    for (const start of ["pounce", "claw", "slip"] as Move[]) {
      for (const pressed of ["leap", "slip", "pounce", "claw"] as Move[]) {
        let s = step(wait(open, step(running(), [start], open), 70), ["leap"], open);
        expect(s.phase).toBe("air");
        while (s.phase === "air") {
          const next = step(s, [pressed], open);
          if (next.phase === "air") expect(next.vx).toBeLessThanOrEqual(s.vx);
          s = next;
        }
      }
    }
    expect(speeds(open, step(running(), ["leap"], open), "run").every((v) => v === 6)).toBe(true);
  });
});

describe("speed stays earned", () => {
  it("no pounce-and-leap rhythm holds a sprint", () => {
    for (let every = 100; every <= 180; every += 8) {
      for (let leapAfter = 6; leapAfter <= 42; leapAfter += 6) {
        let s = running();
        const from = s;
        for (let i = 0; i < 2400; i++) {
          const at = i % every;
          s = step(s, at === 0 ? ["pounce"] : at === leapAfter ? ["leap"] : [], open);
        }
        const average = (s.x - from.x) / 20;
        expect(average, `pounce every ${every}, leap after ${leapAfter}`).toBeLessThan(8.5);
      }
    }
  });
  it("a landing keeps half of the speed above running", () => {
    const falling: SimState = { ...initialState(), phase: "air", y: 0.01, vx: 10, vy: -5 };
    const landed = until(open, falling, inPhase("run"));
    expect(landed.vx).toBeCloseTo(8, 0);
  });
  it("a wall kick recovers to running speed and no more", () => {
    const kick: SimState = { ...initialState(), phase: "air", y: 30, vx: -3, vy: 8, kicked: true };
    expect(wait(open, kick, 100).vx).toBe(6);
  });
  it("a slide sheds sprint speed", () => {
    const s = step({ ...running(), vx: 10 }, ["slip"], open);
    expect(wait(open, s, 55).vx).toBeLessThanOrEqual(6);
  });
  it("a leap from a standstill pushes off, but slower than a run", () => {
    expect(step({ ...running(), vx: 0 }, ["leap"], open).vx).toBe(3);
  });
  it("a late leap off an edge adds no speed", () => {
    const off: SimState = { ...initialState(), phase: "air", y: 5, vx: 2, edgeGrace: 5 };
    const s = step(off, ["leap"], open);
    expect(s.vy).toBeGreaterThan(5);
    expect(s.vx).toBe(2);
  });
});

it("mashing leap and slip at a wall always gets past it in the end", () => {
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const patterns: Move[][] = [["leap", "leap", "slip"], ["leap", "slip"], ["leap"], ["leap", "slip", "slip"]];
  for (const h of [0.4, 0.9, 2.2, 3]) {
    const lvl = level(20, { x: 10, y: 0, w: 3, h });
    for (const pattern of patterns) {
      for (const every of [6, 8, 10, 14, 18]) {
        for (const unevenness of [0, 0.6]) {
          let s = initialState();
          for (let next = 0, n = 0; s.phase !== "finished"; ) {
            if (s.tick > 40 * 120) expect.fail(`${pattern} every ${every} is stuck at x=${s.x}, wall ${h} m`);
            const press = s.tick >= next;
            if (press) next += every * (1 + (random() - 0.5) * unevenness);
            s = step(s, press ? [pattern[n++ % pattern.length]!] : [], lvl);
          }
        }
      }
    }
  }
});

describe("claw", () => {
  it("brakes on the ground, then runs again", () => {
    const s = wait(open, step(running(), ["claw"], open), 30);
    expect(s.phase).toBe("brake");
    expect(s.vx).toBeLessThan(3);
    expect(wait(open, s, 20).phase).toBe("run");
  });
  it("clings to a clingable wall for at most 1 second", () => {
    const lvl = level(20, curtain);
    const s = step(atWall(lvl), ["claw"], lvl);
    expect(s.phase).toBe("cling");
    expect(wait(lvl, s, 118).phase).toBe("cling");
    expect(wait(lvl, s, 122).phase).toBe("twist");
  });
  it("leaves time to react: fabric holds the cat for 0.6 seconds before it falls", () => {
    const lvl = level(20, curtain);
    expect(wait(lvl, atWall(lvl), 70).phase).toBe("wall");
    expect(wait(lvl, atWall(lvl), 74).phase).toBe("twist");
  });
  it("does not cling to a plain wall", () => {
    const lvl = level(20, tall);
    expect(step(atWall(lvl), ["claw"], lvl).phase).toBe("wall");
  });
  it.each<Move>(["leap", "slip"])("%s ends a cling at once", (move) => {
    const lvl = level(20, curtain);
    expect(step(step(atWall(lvl), ["claw"], lvl), [move], lvl).phase).toBe("air");
  });
});

describe("wall-kick", () => {
  // 2.2 m: a normal leap rises about 1.3 m.
  const lvl = level(20, { x: 10, y: 0, w: 3, h: 2.2 });
  it("reaches a ledge that a normal leap cannot, without scrambling", () => {
    const kick = play(lvl, [{ x: 8.4, move: "leap" }, { x: 9, move: "leap", phase: "wall" }]);
    expect(kick.phases).not.toContain("scramble");
    expect(kick.end.tick).toBeLessThan(play(lvl).end.tick);
    for (let x = 6; x < 9.4; x += 0.1) {
      expect(play(lvl, [{ x, move: "leap" }]).phases).toContain("scramble");
    }
  });
  it("faces backwards, then forwards again", () => {
    const s = step(atWall(lvl), ["leap"], lvl);
    expect([s.facing, s.vx < 0, s.vy > 0]).toEqual([-1, true, true]);
    expect(wait(lvl, s, 30).facing).toBe(1);
  });
  it("does nothing once the wall phase is over", () => {
    const s = until(lvl, atWall(lvl), inPhase("twist"));
    expect(step(s, ["leap"], lvl).phase).toBe("twist");
  });
});

describe("the numbers in the plan", () => {
  /** The first number of steps for which `works` gives a different answer than for 0. */
  const flipsAt = (works: (ticks: number) => boolean) => {
    for (let n = 1; n < 400; n++) if (works(n) !== works(0)) return n;
    throw new Error("never changes");
  };

  it("a blocked move waits 12 steps", () => {
    const up = step(running(), ["leap"], open);
    const landed = until(open, up, inPhase("run")).tick;
    const kept = (early: number) =>
      wait(open, step(until(open, up, (s) => s.tick === landed - 1 - early), ["leap"], open), early + 3).phase === "air";
    // Landing shows one step before the cat may leap again, so 11 early means 12 of waiting.
    expect(flipsAt(kept)).toBe(12);
  });
  it("a leap counts for 10 steps after running off an edge", () => {
    const ledge = level(100, { x: 0, y: 0, w: 8, h: 2 });
    const off = until(ledge, { ...initialState(), y: 2 }, inPhase("air"));
    expect(flipsAt((n) => step(wait(ledge, off, n), ["leap"], ledge).vy > 5)).toBe(10);
  });
  it.each<Move>(["slip", "pounce"])("a leap also counts just after a %s carries the cat off an edge", (move) => {
    const ledge = level(100, { x: 0, y: 0, w: 8, h: 2 });
    const start = until(ledge, { ...initialState(), y: 2 }, (s) => s.x >= 6.5);
    const off = until(ledge, step(start, [move], ledge), inPhase("air"));
    expect(step(off, ["leap"], ledge).vy).toBeGreaterThan(5);
  });
  it("a pounce rests for 90 steps", () => {
    const done = until(open, step(running(), ["pounce"], open), inPhase("run"));
    const first = flipsAt((n) => step(wait(open, done, n), ["pounce"], open).phase === "pounce");
    expect(first).toBeGreaterThanOrEqual(88);
    expect(first).toBeLessThanOrEqual(91);
  });
  it("the cat makes a ledge it misses by 0.14 m, but not by 0.16 m", () => {
    const wall = level(20, { x: 10, y: 0, w: 3, h: 2 });
    const reach = (miss: number) =>
      step({ ...initialState(), phase: "air", x: 9.49, y: 2 - miss, vx: 6 }, [], wall).phase;
    expect([reach(0.14), reach(0.16)]).toEqual(["run", "wall"]);
  });
  it("squeezing is slow", () => {
    const s = until(level(30, { ...gap, w: 6 }), initialState(), inPhase("squeeze"));
    expect(wait(level(30, { ...gap, w: 6 }), s, 60).x - s.x).toBeCloseTo(0.6, 2);
  });
});

it("leaping again in the air does nothing", () => {
  const up = wait(open, step(running(), ["leap"], open), 3);
  expect(step(up, ["leap"], open).vy).toBeLessThan(up.vy);
});

it("cannot pounce off a wall or out of a cling", () => {
  const lvl = level(20, curtain);
  expect(step(atWall(lvl), ["pounce"], lvl).phase).toBe("wall");
  expect(step(step(atWall(lvl), ["claw"], lvl), ["pounce"], lvl).phase).toBe("cling");
});

describe("one wall-kick per climb", () => {
  const cues = (...moves: [Move, Phase][]) => [{ x: 8.4, move: "leap" as Move }, ...moves.map(([move, phase]) => ({ x: 9, move, phase }))];
  it("a second kick is blocked until the cat lands or clings", () => {
    const lvl = level(20, { ...curtain, h: 3.4 });
    expect(play(lvl, cues(["leap", "wall"], ["leap", "wall"])).phases).toContain("twist");
    expect(play(lvl, cues(["leap", "wall"], ["claw", "wall"], ["leap", "cling"])).phases).not.toContain("twist");
  });
  it("landing allows a kick again", () => {
    const two = level(40, { x: 10, y: 0, w: 3, h: 2.2 }, { x: 25, y: 0, w: 3, h: 2.2 });
    const run = play(two, [...cues(["leap", "wall"]), { x: 23.4, move: "leap" }, { x: 24, move: "leap", phase: "wall" }]);
    expect(run.phases).not.toContain("twist");
  });
});

it("a slip that would end right at a gap carries on through it", () => {
  let tried = 0;
  for (let x = 6; x < 9; x += 0.05) {
    const s = wait(open, step(until(open, initialState(), (n) => n.x >= x), ["slip"], open), 60);
    const front = s.x + 0.5;
    if (front < 9.55 || front > 9.95) continue;
    tried++;
    expect(play(level(20, gap), [{ x, move: "slip" }]).phases).not.toContain("stumble");
  }
  expect(tried).toBeGreaterThan(3);
});

it.each([0.5, 0.51, 0.6, 1])("a block %f m after a low gap does not trap the cat", (space) => {
  play(level(30, gap, { x: 12 + space, y: 0, w: 1, h: 0.4 }));
});

it("random moves never trap the cat or put it inside a solid", () => {
  const all: Move[] = ["leap", "slip", "pounce", "claw"];
  const lvl = level(60, low, { ...curtain, x: 18 }, { ...gap, x: 26 }, { x: 34, y: 0, w: 6, h: 1 },
    { x: 36, y: 1.2, w: 2, h: 1 }, { x: 44, y: 0, w: 1, h: 0.4 }, { x: 48, y: 1, w: 3, h: 0.2 });
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let run = 0; run < 60; run++) {
    const cues = Array.from({ length: 40 }, () => ({ x: random() * 58, move: all[Math.floor(random() * 4)]! }));
    play(lvl, cues.sort((a, b) => a.x - b.x));
  }
});

it("a leap from an edge uses up the grace, so there is no double jump", () => {
  const ledge = level(100, { x: 0, y: 0, w: 8, h: 2 });
  const first = step(until(ledge, { ...initialState(), y: 2 }, inPhase("air")), ["leap"], ledge);
  expect(step(first, ["leap"], ledge).vy).toBeLessThan(first.vy);
});
