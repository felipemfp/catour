import { TICKS_PER_SECOND } from "./types";

// In a chase, everything gets faster together: the steps of the simulation follow each other more quickly.
// So whatever fits at the start still fits later, and only the player has less time.

/** For so many seconds, a chase runs in real time. */
const STEADY_S = 90;
/** After so many more seconds it runs twice as fast. */
const DOUBLE_S = 75;

/** How many steps a chase has done after so many seconds. */
export function ticksAt(seconds: number): number {
  const more = Math.max(0, seconds - STEADY_S);
  return TICKS_PER_SECOND * (seconds + (more * more) / (2 * DOUBLE_S));
}

/** How many real seconds a chase has lasted after so many steps. */
export function secondsAt(ticks: number): number {
  const run = ticks / TICKS_PER_SECOND;
  if (run <= STEADY_S) return run;
  return STEADY_S + Math.sqrt(DOUBLE_S * DOUBLE_S + 2 * DOUBLE_S * (run - STEADY_S)) - DOUBLE_S;
}

/** How many times as fast as at the start. */
export const paceAt = (ticks: number) => 1 + Math.max(0, secondsAt(ticks) - STEADY_S) / DOUBLE_S;
