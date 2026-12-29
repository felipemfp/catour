/** What a believable run of a level looks like. The game and the server both use this. */
export interface LevelRules {
  id: string;
  minTimeMs: number;
  maxCatches: number;
}

/** Provisional until Task 22. */
export const LEVELS: LevelRules[] = [
  { id: "graybox", minTimeMs: 20_000, maxCatches: 6 },
  { id: "apartment-1", minTimeMs: 45_000, maxCatches: 14 },
  { id: "rooftops-1", minTimeMs: 45_000, maxCatches: 13 },
  { id: "stairwell-1", minTimeMs: 45_000, maxCatches: 12 },
  { id: "shop-1", minTimeMs: 43_000, maxCatches: 13 },
  { id: "neighbour-1", minTimeMs: 43_000, maxCatches: 14 },
];
