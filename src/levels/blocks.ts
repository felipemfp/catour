import type { Point, Solid } from "../game/types";

// The parts the box levels are made of. `base` is the height of what a thing stands on.

export const block = (x: number, w: number, h: number, base = 0): Solid => ({ x, y: base, w, h });
/** The ground itself, raised: a roof or a floor of a house. */
export const ground = (x: number, to: number, h: number): Solid => ({ x, y: 0, w: to - x, h });
/** Hangs so low that the cat has to slip under it, and too tall for one leap. The way over it is a wall kick. */
export const low = (x: number, w: number, base = 0, h = 1.75): Solid => ({ x, y: base + 0.2, w, h });
/** Purple. The cat runs under it, or climbs it to whatever is behind its top, 2.8 metres up. */
export const drape = (x: number, base = 0): Solid => ({ x, y: base + 1, w: 0.8, h: 1.8, clingable: true });
export const plank = (x: number, to: number, y: number): Solid => ({ x, y: y - 0.1, w: to - x, h: 0.1 });

/** The dot's line, as flat stretches: from this x on, it runs at this height. */
export function route(length: number, ...stretches: [x: number, y: number][]): Point[] {
  const points: Point[] = [];
  stretches.forEach(([x, y], i) => {
    const to = stretches[i + 1]?.[0] ?? length + 1;
    points.push({ x, y }, { x: Math.max(x, to - 1), y });
  });
  return points;
}
