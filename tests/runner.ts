import { CAT_HEIGHT, CAT_WIDTH } from "../src/game/collide";
import { chase, startChase } from "../src/game/chase";
import { paceAt } from "../src/game/pace";
import type { Level, Move, SimState } from "../src/game/types";

/** Always the same numbers from 0 to 1 for the same seed. */
export function randomly(seed: number): () => number {
  let at = (seed * 2654435 + 1) % 2147483647;
  return () => (at = (at * 48271) % 2147483647) / 2147483647;
}

export interface Habits {
  /** Usual error of the hands, in milliseconds. It stays the same when the game gets faster. */
  error?: number;
  /** Share of things that are noticed too late to do anything. */
  misses?: number;
  sprints?: boolean;
  random?: () => number;
  /** One wrong key, as soon as the cat is this far. */
  blunder?: { x: number; move: Move };
}

const up = (height: number) => (8.5 - Math.sqrt(8.5 ** 2 - 56 * height)) / 28;
const down = (height: number) => (8.5 + Math.sqrt(8.5 ** 2 - 56 * height)) / 28;

/** Plays the chase as a person would, looking ahead, until the dog has the cat or `until` returns true. */
export function flee(level: Level, { error = 0, misses = 0, sprints = true, random = () => 0.5, blunder }: Habits = {}, until: (s: SimState) => boolean = () => false) {
  let s = startChase();
  const states = [s];
  const gauss = () => (error ? Math.sqrt(-2 * Math.log(random() || 1e-9)) * Math.cos(2 * Math.PI * random()) : 0);
  let slip = gauss();
  let asleep = random() < misses;
  let seen = -1;
  let blundered = false;
  let next = 0; // the street has over a thousand things, and the cat has passed most of them
  while (s.phase !== "finished" && !until(s)) {
    const front = s.x + CAT_WIDTH;
    // The same error of the hands is a longer way when everything is faster.
    const off = (slip * error) / 1000 * s.vx * paceAt(s.tick);
    let move: Move | null = null;
    if (s.phase === "wall" && !s.kicked) move = s.phaseTicks < 8 ? null : "leap";
    else if (s.phase === "run") {
      while (next < level.solids.length && level.solids[next]!.x < front - 0.01) next++;
      const o = level.solids.slice(next, next + 8).find((o) => o.x >= front - 0.01 && o.y < s.y + CAT_HEIGHT && o.y + o.h > s.y + 0.01);
      const gap = o ? o.x - front : Infinity;
      const top = o ? o.y + o.h - s.y : 0;
      if (o && o.x !== seen) {
        seen = o.x;
        slip = gauss();
        asleep = random() < misses;
      }
      if (o && !asleep) {
        const wide = o.w < 2.2 ? down(Math.min(1.28, top)) - (o.w + CAT_WIDTH) / Math.max(3, s.vx) : down(Math.min(1.28, top));
        const at = o.y - s.y > 0.1 ? 1.1 : top > 1.25 ? s.vx * 0.27 : (s.vx * (up(top) + Math.max(up(top), wide))) / 2;
        if (gap < at + off) move = o.y - s.y > 0.1 ? "slip" : "leap";
      }
      if (!move && sprints && s.pounceRest === 0 && gap > 8 && s.vx > 5.5) move = "pounce";
    }
    if (blunder && !blundered && s.x >= blunder.x) [move, blundered] = [blunder.move, true];
    s = chase(s, move ? [move] : [], level);
    states.push(s);
  }
  const count = (phase: string) => states.filter((t, i) => i > 0 && t.phase === phase && states[i - 1]!.phase !== phase).length;
  return { end: s, states, stumbles: count("stumble") + count("twist") };
}
