import type { LevelRules } from "./levels";

/** Points for touching the laser dot. Worth 2 seconds. */
export const CATCH_BONUS = 200;

/** One second is worth 100 points. Time stops counting after 120 seconds. */
export function score(timeMs: number, catches: number): number {
  return Math.max(0, Math.floor((120_000 - timeMs) / 10)) + catches * CATCH_BONUS;
}

/** The points for a run of any level. In a chase, one point is a hundredth of a second. */
export const scoreOf = ({ survival }: Pick<LevelRules, "survival">, timeMs: number, catches: number): number =>
  survival ? Math.floor(timeMs / 10) : score(timeMs, catches);
