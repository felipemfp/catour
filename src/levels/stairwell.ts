import type { Level, Point, Solid } from "../game/types";
import type { StairLook, StairThing } from "../render/stairwell";
import { block, drape, ground, low, plank } from "./blocks";

const as = (look: StairLook, solid: Solid): StairThing => ({ ...solid, look });
type Thing = (x: number, base: number) => StairThing;

const solids: StairThing[] = [];
const dotRoute: Point[] = [{ x: 0, y: 0.15 }];
let at = 0;
let floor = 0;
/** The height of the floor before this one. */
let before = 0;

/** Level ground of this length, with things on it at so many metres from its start. */
function landing(length: number, ...things: Thing[]): void {
  if (floor > 0) solids.push({ ...as("floor", ground(at, at + length, floor)), from: before });
  before = floor;
  solids.push(...things.map((thing) => thing(at, floor)));
  dotRoute.push({ x: at + 0.5, y: floor + 0.15 }, { x: at + length - 1, y: floor + 0.15 });
  at += length;
}
/** Stairs for a cat: each step takes a leap. */
function flight(steps: number, rise = 0.55, deep = 5.5): void {
  for (let i = 0; i < steps; i++) {
    floor += rise;
    landing(deep);
  }
}
/** Straight up: a wall kick for up to 2.2 metres. Purple can be higher, and needs claws. */
function up(rise: number, purple = false): void {
  if (purple) solids.push(as("rug", { x: at - 0.5, y: floor, w: 0.5, h: rise + 0.1, clingable: true }));
  floor += rise;
}
const pot = (look: StairLook, dx: number): Thing => (x, base) => as(look, block(x + dx, 0.7, 0.45, base));
const gate = (look: StairLook, dx: number): Thing => (x, base) => as(look, low(x + dx, 1.6, base));
/** A way over the landing, for the dot. */
function detour(length: number, ...things: Thing[]): void {
  const [x, base] = [at, floor];
  landing(length, ...things);
  solids.push(as("rug", drape(x + 9, base)), as("board", plank(x + 9.8, x + 17, base + 2.8)), as("board", plank(x + 19.6, x + length - 9, base + 2.8)));
  dotRoute.splice(-2, 2, { x: x + 0.5, y: base + 0.15 }, { x: x + 8, y: base + 0.15 }, { x: x + 9, y: base + 2.95 }, { x: x + length - 9, y: base + 2.95 }, { x: x + length - 7, y: base + 0.15 });
}

landing(26, pot("planter", 13));
flight(3);
landing(20, gate("letterboxes", 7));
up(2);
landing(20, pot("parcels", 10));
flight(3);
detour(42, pot("bottles", 26));
up(2.1);
landing(20, gate("piano", 7));
up(2.8, true);
landing(18, pot("suitcase", 9));
flight(3);
landing(24, gate("cupboard", 6), pot("planter", 15));
up(2.1);
detour(42, gate("meters", 18));
up(2.8, true);
landing(18, pot("bottles", 9));
flight(3);
detour(42, pot("parcels", 26));
up(2);
landing(20, gate("bookcase", 7));
up(2.8, true);
landing(16);
up(2.1);
landing(26, pot("suitcase", 10));
const LENGTH = at;
landing(40);
solids.sort((a, b) => a.x - b.x);

/** Up through the house to the roof. Leaps onto stairs, wall kicks and claws. */
export const stairwell: Level = { id: "stairwell-1", length: LENGTH, solids, dotRoute };
