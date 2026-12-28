import { describe, expect, it } from "vitest";
import { Coach } from "../src/game/coach";
import { initialState, step } from "../src/game/sim";
import type { Move, SimState } from "../src/game/types";
import type { Furniture } from "../src/levels/apartment";
import { training } from "../src/levels/training";

const MOVES: Move[] = ["leap", "slip", "pounce", "claw"];

/** Plays the training. `player` is asked at every step; while time stands still it is told which move is wanted. */
function train(player: (wanted: Move | null, tick: number, s: SimState) => Move[]) {
  const coach = new Coach(training.lessons);
  let s = initialState();
  const states: SimState[] = [s];
  const done: string[] = [];
  let refused = 0;
  for (let asked = 0; s.phase !== "finished"; asked++) {
    if (asked > 60_000) throw new Error(`stuck at x=${s.x.toFixed(1)} in ${s.phase}`);
    const lesson = coach.waiting(s);
    const moves = coach.filter(s, player(lesson?.move ?? null, asked, s));
    if (lesson && !moves) {
      refused++;
      continue; // time stands still
    }
    if (lesson) done.push(`${lesson.move} ${lesson.title}`);
    s = step(s, moves ?? [], training);
    states.push(s);
  }
  return { end: s, states, done, refused };
}
/** The same numbers every time. */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe("the training", () => {
  const obedient = train((wanted) => (wanted ? [wanted] : []));

  it("teaches every move", () => {
    expect(new Set(training.lessons.map((l) => l.move))).toEqual(new Set(MOVES));
    expect(obedient.done).toHaveLength(training.lessons.length);
  });
  it("following a lesson gets the cat past it without a stumble", () => {
    const lessons = training.lessons.map((l) => l.at);
    // Practice pieces come without help, so the cat may stumble there, but not within a lesson.
    const falls = obedient.states.filter((s, i) => s.phase === "stumble" && obedient.states[i - 1]!.phase !== "stumble").map((s) => s.x);
    for (const x of falls) expect(training.practice.some((p) => Math.abs(p - x) < 2), `stumble at ${x}`).toBe(true);
    expect(lessons).toEqual([...lessons].sort((a, b) => a - b));
  });
  it("gets the cat on top of the coats, by the same moves as in the apartment", () => {
    const at = (training.solids as Furniture[]).find((o) => o.look === "coats")!;
    expect(obedient.states.some((s) => s.phase === "run" && s.x > at.x && s.y > 2.6)).toBe(true);
    expect(training.lessons.filter((l) => l.at > at.x - 3 && l.at < at.x + 1).map((l) => l.move)).toEqual(["leap", "claw", "leap", "claw", "leap"]);
  });
  it("what it says about purple gets the cat over the curtain, from wherever it leaps", () => {
    const [, curtain] = training.practice as [number, number];
    for (let distance = 0.4; distance <= 3.4; distance += 0.2) {
      let leapt = false;
      const { states } = train((wanted, _, s) => {
        if (wanted) return [wanted];
        if (Math.abs(s.x - curtain) > 6) return [];
        if (!leapt && s.x + 0.6 > curtain - distance) return (leapt = true), ["leap"];
        // Somebody new, who takes 0.5 seconds to see it and press.
        if (leapt && s.phase === "wall" && s.phaseTicks === 60) return ["claw"];
        return s.phase === "cling" && s.phaseTicks === 60 ? ["leap"] : [];
      });
      const fell = states.some((s) => s.phase === "stumble" && Math.abs(s.x - curtain) < 6);
      expect(fell, `leaping ${distance.toFixed(1)} m before it`).toBe(false);
    }
  });
  it("the dot is caught by the leap that its lesson asks for", () => {
    const caught = obedient.states.find((s) => s.dot.catches === 1)!;
    expect(caught.phase).toBe("air");
    expect(obedient.end.dot.catches).toBe(1);
  });
  it("takes well under a minute", () => {
    expect(obedient.end.tick / 120).toBeGreaterThan(20);
    expect(obedient.end.tick / 120).toBeLessThan(50);
  });
  it("a wrong move changes nothing and does not pass the lesson", () => {
    const stubborn = train((wanted, tick) => (wanted ? [tick % 50 ? MOVES.find((m) => m !== wanted)! : wanted] : []));
    expect(stubborn.refused).toBeGreaterThan(100);
    expect(stubborn.end).toEqual(obedient.end);
  });
  it("whatever is pressed, every lesson comes, works and is not skipped", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const roll = dice(seed * 7919);
      const often = 0.002 + 0.1 * roll();
      const wild = train(() => (roll() < often ? [MOVES[Math.floor(roll() * 4)]!] : []));
      expect(wild.done, `seed ${seed}`).toEqual(obedient.done);
      const at = (training.solids as Furniture[]).find((o) => o.look === "coats")!;
      expect(wild.states.some((s) => s.x > at.x && s.y > 2.6), `coats, seed ${seed}`).toBe(true);
      expect(wild.end.dot.catches, `dot, seed ${seed}`).toBeGreaterThan(0);
    }
  });
  it("without a finger lifted, time waits at the first lesson for good", () => {
    expect(() => train(() => [])).toThrow(/stuck at x=1\d/);
  });
});
