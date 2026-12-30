import { CAT_WIDTH } from "./collide";
import { secondsAt } from "./pace";
import { initialState, step } from "./sim";
import { TICKS_PER_SECOND, type Level, type Move, type Phase, type SimState } from "./types";

const DT = 1 / TICKS_PER_SECOND;
/** How far the dog is behind the cat at the start, and at most, in metres. */
export const HEAD_START = 8;
/** The server takes no longer runs. By then everything is several times as fast, so nobody gets here. */
export const LONGEST_S = 590;

/** How fast the dog closes in, in metres per second, while the cat does something that no thing on the way asks for. */
const CLOSES: Partial<Record<Phase, number>> = { stumble: 4.4, twist: 4.4, scramble: 3, brake: 2.5, slip: 2.5, cling: 2.5, squeeze: 1 };
/** Running pace, as in sim.ts. What the cat does faster than that wins distance. */
const RUN_SPEED = 6;
/** The dog sees a sprint coming, so only this share of it counts. */
const SPRINT_KEEPS = 0.2;

export const startChase = (): SimState => ({ ...initialState(), dog: { gap: HEAD_START } });

/** Slipping is free from a little before a hanging thing until a little after it. */
function isBelow(x: number, level: Level): boolean {
  return level.solids.some((o) => o.y > 0 && o.x - 3 < x + CAT_WIDTH && o.x + o.w + 1.5 > x);
}

/** How the dog's distance changes, in metres per second. */
function drift(s: SimState, level: Level): number {
  const closes = s.phase === "slip" && isBelow(s.x, level) ? 0 : CLOSES[s.phase] ?? 0;
  return closes ? -closes : Math.max(0, s.vx - RUN_SPEED) * SPRINT_KEEPS;
}

/** Advances a chase by one step. Pure, as `step` is. The run ends when the dog has the cat. */
export function chase(state: SimState, moves: Move[], level: Level): SimState {
  if (state.phase === "finished") return state;
  const near = nearby(level, state.x);
  const s = step(state, moves, near);
  const gap = Math.min(HEAD_START, state.dog!.gap + drift(s, near) * DT);
  if (gap > 0 && s.phase !== "finished" && secondsAt(s.tick) < LONGEST_S) return { ...s, dog: { gap } };
  return { ...s, phase: "finished", phaseTicks: 0, dog: { gap: 0 } };
}

const STRETCH = 20;
const stretches = new WeakMap<Level, Map<number, Level>>();
/** The level without what is far away: a street has over a thousand things, and every step looks at all it is given. */
function nearby(level: Level, x: number): Level {
  let known = stretches.get(level);
  if (!known) stretches.set(level, (known = new Map()));
  const at = Math.floor(x / STRETCH);
  let part = known.get(at);
  if (!part) {
    const [from, to] = [at * STRETCH - 10, (at + 1) * STRETCH + 10];
    known.set(at, (part = { ...level, solids: level.solids.filter((o) => o.x < to && o.x + o.w > from) }));
  }
  return part;
}
