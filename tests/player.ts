import { CAT_HEIGHT, CAT_WIDTH } from "../src/game/collide";
import { dotPosition } from "../src/game/dot";
import { initialState, step } from "../src/game/sim";
import type { Level, Move, Solid } from "../src/game/types";

export interface Style {
  /** Leaves the fastest line when the dot is coming within reach there. */
  chases: boolean;
  /** Overrides which cupboards and coats to climb, by their left edge. */
  climbs?: number[];
  /** Seconds between sprints. */
  sprintEvery?: number;
  /** Returns how many metres too early (above 0) or too late a move is made. */
  slack?: () => number;
}

const LEAP = 8.5;
const GRAVITY = 28;
/** When a leap passes `height` on the way up and on the way down, in seconds. */
function passes(height: number): [up: number, down: number] {
  const root = Math.sqrt(LEAP ** 2 - 2 * GRAVITY * height);
  return [(LEAP - root) / GRAVITY, (LEAP + root) / GRAVITY];
}

/**
 * Plays a level by looking ahead, the way a person does: leap over what is low, slip under
 * what hangs, kick off what is tall, and sprint when the way is clear.
 */
export function playLevel(level: Level, { chases, climbs, sprintEvery = 2.5, slack = () => 0 }: Style) {
  let s = initialState();
  const states = [s];
  const moves: { tick: number; move: Move }[] = [];
  let sprinted = -Infinity;
  let early = slack();
  let climbing: Solid | null = null;

  const decide = (): Move | null => {
    const front = s.x + CAT_WIDTH;
    // Hands take a moment, even when the kick was planned.
    if (s.phase === "wall") return s.phaseTicks < 6 ? null : s.kicked ? "claw" : "leap";
    if (s.phase === "cling") return s.phaseTicks < 18 ? null : "leap";
    if (s.phase !== "run") return null;

    const ahead = level.solids.filter((o) => o.x >= front - 0.01).sort((a, b) => a.x - b.x);
    const arrival = s.x + (s.dot.lead / 2) * 6.5;
    const dot = dotPosition(s.dot.lead / 2 * 6.5, s.x, level);
    const seen = chases && s.dot.lead < 9.5 && dot;

    // Follow the shelves while the dot is up there.
    if (s.y > 1.95) {
      const under = level.solids.find((o) => Math.abs(o.y + o.h - s.y) < 0.01 && o.x < front && o.x + o.w > s.x);
      const next = ahead.find((o) => Math.abs(o.y + o.h - s.y) < 0.3);
      if ((chases || climbs) && under && next && next.x - under.x - under.w < 3.2 && under.x + under.w - s.x < 0.4) return "leap";
    }
    // A cupboard or coats that can be climbed: only worth it for the dot.
    const face = ahead.find((o) => o.y === 1 && s.y === 0);
    const worthIt = face && (climbs ? climbs.includes(face.x) : seen && dot.y > 2 && arrival > face.x + 1);
    if (worthIt && face.x - front < s.vx * 0.29 + early) {
      climbing = face;
      return "leap";
    }

    const blocks = (o: Solid) => o.y < s.y + CAT_HEIGHT && o.y + o.h > s.y + 0.01;
    const table = ahead.find((o) => o.y > 0.5 && o.y + o.h < 1 && s.y === 0);
    const under = table && seen && dot.y < 1 && arrival > table.x - 2 && arrival < table.x + table.w;
    const obstacle = ahead.find((o) => blocks(o) || (o === table && !under));
    const gap = obstacle ? obstacle.x - front : Infinity;
    if (obstacle && obstacle.y - s.y > 0.1 && obstacle !== table) {
      if (gap < 1.1 + early) return "slip";
    } else if (obstacle) {
      const height = obstacle.y + obstacle.h - s.y;
      if (height > 1.2) {
        if (gap < s.vx * 0.27 + early) return "leap";
      } else {
        const [up, down] = passes(height);
        // Land on wide things; clear narrow ones completely.
        const last = obstacle.w < 1.5 ? down - (obstacle.w + CAT_WIDTH) / s.vx : down;
        if (gap < (s.vx * (up + Math.max(up, last))) / 2 + early) return "leap";
      }
    }
    // Nobody sprints into a climb, or along a shelf with an edge coming up.
    if ((worthIt && face.x - front < 9) || ((chases || climbs) && s.y > 1.95)) return null;
    if (gap > 8 && s.pounceRest === 0 && (s.tick - sprinted) / 120 > sprintEvery && s.vx > 5.5) return "pounce";
    return null;
  };

  const climbed: Solid[] = [];
  while (s.phase !== "finished") {
    if (s.tick > 200 * 120) throw new Error(`stuck at x=${s.x.toFixed(1)} in ${s.phase}`);
    const move = decide();
    if (move === "pounce") sprinted = s.tick;
    if (move) {
      moves.push({ tick: s.tick, move });
      early = slack();
    }
    s = step(s, move ? [move] : [], level);
    states.push(s);
    if (climbing && s.phase === "run" && s.y > 1.95) climbed.push(climbing);
    if (s.phase === "run") climbing = null;
  }
  const count = (phase: string) => states.filter((t, i) => i > 0 && t.phase === phase && states[i - 1]!.phase !== phase).length;
  return { end: s, states, moves, stumbles: count("stumble"), climbed };
}
