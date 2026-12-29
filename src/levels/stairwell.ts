import type { Level, Point, Solid } from "../game/types";
import { block, drape, ground, low, plank } from "./blocks";

const solids: Solid[] = [];
const dotRoute: Point[] = [{ x: 0, y: 0.15 }];
let at = 0;
let floor = 0;

/** Level ground of this length, with things on it at so many metres from its start. */
function landing(length: number, ...things: ((x: number, base: number) => Solid)[]): void {
  if (floor > 0) solids.push(ground(at, at + length, floor));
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
  if (purple) solids.push({ x: at - 0.5, y: floor, w: 0.5, h: rise + 0.1, clingable: true });
  floor += rise;
}
const pot = (dx: number, h = 0.45) => (x: number, base: number) => block(x + dx, 0.7, h, base);
const gate = (dx: number, w = 1.6) => (x: number, base: number) => low(x + dx, w, base);
/** A way over the landing, for the dot. */
function detour(length: number, ...things: ((x: number, base: number) => Solid)[]): void {
  const [x, base] = [at, floor];
  landing(length, ...things);
  solids.push(drape(x + 9, base), plank(x + 9.8, x + 17, base + 2.8), plank(x + 19.6, x + length - 9, base + 2.8));
  dotRoute.splice(-2, 2, { x: x + 0.5, y: base + 0.15 }, { x: x + 8, y: base + 0.15 }, { x: x + 9, y: base + 2.95 }, { x: x + length - 9, y: base + 2.95 }, { x: x + length - 7, y: base + 0.15 });
}

landing(26, pot(13));
flight(3);
landing(20, gate(7));
up(2);
landing(20, pot(10));
flight(3);
detour(42, pot(26));
up(2.1);
landing(20, gate(7));
up(2.8, true);
landing(18, pot(9));
flight(3);
landing(24, gate(6), pot(15));
up(2.1);
detour(42, gate(18));
up(2.8, true);
landing(18, pot(9));
flight(3);
detour(42, pot(26));
up(2);
landing(20, gate(7));
up(2.8, true);
landing(16);
up(2.1);
landing(26, pot(10));
const LENGTH = at;
landing(40);
solids.sort((a, b) => a.x - b.x);

/** Up through the house to the roof. Leaps onto stairs, wall kicks and claws. */
export const stairwell: Level = { id: "stairwell-1", length: LENGTH, solids, dotRoute };
