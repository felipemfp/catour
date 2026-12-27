export type Move = "leap" | "slip" | "pounce" | "claw";

export type Phase =
  | "run" | "air" | "slip" | "pounce" | "brake" | "cling"
  | "wall" | "twist" | "stumble" | "scramble" | "squeeze" | "finished";

/** A rectangle in metres. `x`, `y` is its bottom-left corner; `y` grows upwards. */
export interface Solid { x: number; y: number; w: number; h: number; clingable?: boolean }
export interface Point { x: number; y: number }

export interface Level {
  id: string;
  /** The run finishes at `x >= length`. */
  length: number;
  solids: Solid[];
  /** Sorted by x, covers 0..length. */
  dotRoute: Point[];
}

export interface SimState {
  /** Steps since the start; 120 per second. */
  tick: number;
  x: number; y: number; vx: number; vy: number;
  phase: Phase;
  /** Steps spent in the current phase. */
  phaseTicks: number;
  /** -1 only during a wall-kick. */
  facing: 1 | -1;
  /** A blocked move, waiting to become allowed. */
  buffered: { move: Move; ticks: number } | null;
  /** Steps until the cat may pounce again. */
  pounceRest: number;
  /** The last wall the cat hit in the air, and how many times in a row. */
  wallX: number;
  wallHits: number;
  /** Steps left in which a leap still counts after running off an edge. */
  edgeGrace: number;
  /** The cat has kicked off a wall and has not landed or clung since. */
  kicked: boolean;
  /** The laser dot: how far ahead of the cat it is, and how often the cat has caught it. */
  dot: { lead: number; catches: number };
}

export const TICKS_PER_SECOND = 120;
