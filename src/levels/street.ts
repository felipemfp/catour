import type { Level, Solid } from "../game/types";
import { block, low } from "./blocks";

/** What a solid is, so that it can be drawn. The simulation ignores `look`. */
export type StreetLook =
  // Low enough to leap over.
  | "bin" | "crates" | "hydrant" | "bench" | "planter"
  // To run along the top of.
  | "car" | "stall"
  // Too tall for a leap: kick off it.
  | "skip" | "van"
  // Hanging, with a gap of 0.2 metres below.
  | "awning" | "shutter" | "barrier" | "lorry";
export interface StreetThing extends Solid { look: StreetLook }

/** A handmade stretch of street. The cat comes in and leaves running on the ground, so any piece can follow any other. */
export interface Piece { length: number; solids: StreetThing[] }

const as = (look: StreetLook, solid: Solid): StreetThing => ({ ...solid, look });
const bin = (x: number) => as("bin", block(x, 0.6, 0.75));
const crates = (x: number) => as("crates", block(x, 0.8, 0.5));
const hydrant = (x: number) => as("hydrant", block(x, 0.4, 0.6));
const bench = (x: number) => as("bench", block(x, 1.6, 0.5));
const planter = (x: number) => as("planter", block(x, 1.2, 0.45));
const car = (x: number) => as("car", block(x, 4, 1.05));
const stall = (x: number, w = 3) => as("stall", block(x, w, 0.85));
const skip = (x: number) => as("skip", block(x, 3, 1.7));
const van = (x: number) => as("van", block(x, 4, 1.9));
const awning = (x: number, w = 1.8) => as("awning", low(x, w));
const shutter = (x: number) => as("shutter", low(x, 1.4));
const barrier = (x: number) => as("barrier", low(x, 1.6));
const lorry = (x: number) => as("lorry", low(x, 5));
const piece = (length: number, ...solids: StreetThing[]): Piece => ({ length, solids });

/** From the easiest to the hardest. */
export const PIECES: readonly (readonly Piece[])[] = [
  [ // One thing at a time.
    piece(22, bin(6), crates(16)),
    piece(15, awning(6)),
    piece(17, car(6)),
    piece(24, planter(6), shutter(17)),
    piece(24, barrier(6), hydrant(18)),
    piece(23, bench(6), bin(17)),
  ],
  [ // Leap and slip in turns.
    piece(27, shutter(5), crates(13), awning(20.5)),
    piece(25, bin(5), bin(12.5), planter(20)),
    piece(25, lorry(5), hydrant(18.5)),
    piece(25, car(5), barrier(18)),
    piece(24, skip(6), crates(18)),
    piece(24, stall(5), stall(11), bin(19)),
  ],
  [ // Less room between them.
    piece(27.5, barrier(4), crates(10.5), shutter(17), hydrant(23.5)),
    piece(23, bin(4.5), awning(11), bench(17.5)),
    piece(22, car(4.5), car(12)),
    piece(28.5, lorry(4), planter(15.5), barrier(22.5)),
    piece(23, van(5), shutter(17.5)),
    piece(24, stall(4.5), stall(10.3), stall(16.1)),
    piece(26, crates(4.5), hydrant(10.5), crates(16.5), awning(20)),
  ],
  [ // No pause at all.
    piece(29, shutter(4), bin(9.8), shutter(15.6), bin(21.4)),
    piece(29, skip(5), barrier(15), planter(21.5)),
    piece(28, lorry(4), crates(14), lorry(18.5)),
    piece(28, car(4.5), stall(11), awning(20.5)),
    piece(24.5, bin(4), hydrant(9), bin(14), hydrant(19)),
    piece(33, van(5), van(15), shutter(27)),
  ],
];

/** Which difficulties take turns from this many metres on. After hard ones comes an easier one, to breathe. */
const COURSE: [from: number, turns: number[]][] = [
  [0, [0]], [130, [0, 1]], [270, [1]], [420, [1, 2]], [560, [2, 2, 1]], [720, [2, 3]], [1000, [3, 3, 2]], [1600, [3, 3, 3, 2]],
];
/** Room to look around before the first thing comes. */
const RUN_UP = 9;
/** Further than any run gets. */
const LENGTH = 18_000;

/** Numbers from 0 to 1 that depend only on the seed. */
function shuffled(seed: number): () => number {
  let at = seed | 0;
  return () => {
    at = (at + 0x6d2b79f5) | 0;
    let mixed = Math.imul(at ^ (at >>> 15), 1 | at);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Handmade pieces in an order that depends on `seed`, for so many metres. Equally hard at the same distance. */
export function shuffle(seed: number, metres = LENGTH - RUN_UP): Piece[] {
  const random = shuffled(seed);
  const pieces: Piece[] = [];
  for (let x = RUN_UP; x < metres;) {
    const turns = COURSE.findLast(([from]) => x >= from)![1];
    const others = PIECES[turns[pieces.length % turns.length]!]!.filter((o) => o !== pieces.at(-1));
    const next = others[Math.floor(random() * others.length)]!;
    pieces.push(next);
    x += next.length;
  }
  return pieces;
}

/** Puts pieces one behind the other. Every chase has the same id: they share one leaderboard. */
export function lay(pieces: Piece[]): Level {
  let at = RUN_UP;
  const solids = pieces.flatMap(({ length, solids }) => {
    const from = at;
    at += length;
    return solids.map((o) => ({ ...o, x: o.x + from }));
  });
  return { id: "chase-1", length: at + 100, solids, dotRoute: [] };
}

/** The street for a chase. */
export const street = (seed: number): Level => lay(shuffle(seed));
