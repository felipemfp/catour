/** How many runs each level's leaderboard keeps. */
export const TOP = 5;

export interface Entry {
  initials: string;
  score: number;
  timeMs: number;
  catches: number;
}

/** Points still missing for the top 5, or 0 if the score gets in. A tie does not: the earlier run stays. */
export function pointsNeeded(scores: Entry[], score: number): number {
  const last = scores[TOP - 1];
  return last ? Math.max(0, last.score - score + 1) : 0;
}
