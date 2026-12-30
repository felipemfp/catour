import { describe, expect, it } from "vitest";
import { chase, HEAD_START, LONGEST_S, startChase } from "../src/game/chase";
import { height, overlapsSolid } from "../src/game/collide";
import { secondsAt } from "../src/game/pace";
import type { Move, SimState } from "../src/game/types";
import { lay, PIECES, shuffle, street } from "../src/levels/street";
import { flee, randomly } from "./runner";

describe("the street", () => {
  const long = (s: SimState) => secondsAt(s.tick) > 240;
  it("is the same for the same seed, and another one for each other", () => {
    expect(street(5)).toEqual(street(5));
    const starts = Array.from({ length: 30 }, (_, i) => JSON.stringify(street(i).solids.slice(0, 12)));
    expect(new Set(starts).size).toBeGreaterThan(25);
  });
  it("has at least 5 pieces of each difficulty, each with room to come in and to leave", () => {
    for (const pieces of PIECES) {
      expect(pieces.length).toBeGreaterThanOrEqual(5);
      for (const { length, solids } of pieces) {
        expect(Math.min(...solids.map((o) => o.x))).toBeGreaterThanOrEqual(3);
        expect(length - Math.max(...solids.map((o) => o.x + o.w))).toBeGreaterThanOrEqual(3);
      }
    }
  });
  // Together these take a few seconds, so each difficulty and way of running is a test of its own.
  it.each(PIECES.flatMap((_, i) => [[i, false], [i, true]] as const))("lets a precise player through any piece after one of difficulty %i, sprinting: %s", (difficulty, sprints) => {
    for (const first of PIECES[difficulty]!) for (const second of PIECES.flat()) {
      const level = lay([first, second]);
      const { end, stumbles } = flee(level, { sprints }, (s) => s.x > 9 + first.length + second.length);
      const names = [first, second].map((o) => o.solids.map((t) => t.look).join("+")).join(" then ");
      expect([stumbles, end.dog!.gap], `${names}, ${sprints ? "sprinting" : "running"}`).toEqual([0, HEAD_START]);
    }
  });
  it("lets a precise player through for minutes", () => {
    for (let seed = 1; seed <= 6; seed++) expect(flee(street(seed), { sprints: seed % 2 === 0 }, long).stumbles, `seed ${seed}`).toBe(0);
  });
  it("never repeats a piece at once", () => {
    // Pieces differ in their looks and places, so a repeat would show as the same row of things twice.
    for (let seed = 1; seed <= 20; seed++) {
      const order = shuffle(seed, 3000);
      order.forEach((o, i) => expect(o, `seed ${seed}, piece ${i}`).not.toBe(order[i + 1]));
    }
  });
  it("is long enough for a sprinting player who is never caught", () => {
    const { end } = flee(street(3), { sprints: true });
    expect(secondsAt(end.tick)).toBeCloseTo(LONGEST_S, 0);
    expect(street(3).solids.at(-1)!.x).toBeGreaterThan(end.x);
  });
  it("never traps the cat or puts it inside something, whatever keys are pressed", () => {
    const moves: Move[] = ["leap", "slip", "pounce", "claw"];
    for (let run = 0; run < 25; run++) {
      const random = randomly(run + 1);
      const level = street(run);
      let s = startChase();
      while (s.phase !== "finished") {
        // The dog waits, so that the cat gets far.
        s = chase({ ...s, dog: { gap: HEAD_START } }, random() < 0.05 ? [moves[Math.floor(random() * 4)]!] : [], level);
        if (s.tick > 200 * 120) break;
        if (s.tick % 5 === 0) expect(overlapsSolid(s.x, s.y, height(s.phase), level.solids.filter((o) => Math.abs(o.x - s.x) < 20)), `at ${s.x}`).toBe(false);
      }
      expect(s.x, `run ${run}`).toBeGreaterThan(400);
    }
  });
});
