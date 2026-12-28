import { TICKS_PER_SECOND, type Level, type Point, type SimState } from "./types";

const DT = 1 / TICKS_PER_SECOND;
/** How far ahead of the cat the dot starts, and escapes to, in metres. */
export const FULL_LEAD = 12;
/** At this speed or faster, in metres per second, the cat gains on the dot. */
export const CHASE_SPEED = 5.4;
export const CLOSING = 2;
const ESCAPING = 4;
/** The cat catches the dot when it is this close to the middle of its body. */
export const CATCH_RADIUS = 0.6;

/** Where the dot is, or null where it has no route: before its start, and past the end of the level. */
export function dotPosition(lead: number, catX: number, level: Level): Point | null {
  const x = catX + lead;
  const route = level.dotRoute;
  if (x > level.length || x < (route[0]?.x ?? 0)) return null;
  const next = route.findIndex((p) => p.x >= x);
  if (next < 0) return null;
  const b = route[next]!;
  const a = route[next - 1] ?? b;
  return { x, y: b.x === a.x ? b.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) };
}

/** Moves the dot by one step. `catX` and `catY` are the middle of the cat's box. */
export function advanceDot(dot: SimState["dot"], catX: number, catY: number, vx: number, level: Level): SimState["dot"] {
  const lead = vx >= CHASE_SPEED ? dot.lead - CLOSING * DT : Math.min(FULL_LEAD, dot.lead + ESCAPING * DT);
  const at = dotPosition(lead, catX, level);
  if (at && Math.hypot(lead, at.y - catY) <= CATCH_RADIUS) return { lead: FULL_LEAD, catches: dot.catches + 1 };
  return { lead: lead <= 0 ? FULL_LEAD : lead, catches: dot.catches };
}
