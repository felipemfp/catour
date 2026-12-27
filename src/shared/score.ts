/** Points for touching the laser dot. Provisional: worth 2 seconds; settled at Gate 3. */
export const CATCH_BONUS = 200;

/** One second is worth 100 points. Time stops counting after 120 seconds. */
export function score(timeMs: number, catches: number): number {
  return Math.max(0, Math.floor((120_000 - timeMs) / 10)) + catches * CATCH_BONUS;
}
