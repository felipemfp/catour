import type { Level, Solid } from "../game/types";

const box = (x: number, w: number, h: number): Solid => ({ x, y: 0, w, h });
/** Something hanging so low that the cat has to slip under it, and too tall to get over. */
const lowGap = (x: number, w: number): Solid => ({ x, y: 0.2, w, h: 6 });

/** Plain rectangles that use every move, to find out whether the movement is fun. */
export const graybox: Level = {
  id: "graybox",
  length: 196,
  solids: [
    // Leap, leap, slip.
    box(14, 0.6, 0.4),
    box(22, 1, 0.6),
    lowGap(30, 3),
    // Leap from top to top.
    box(40, 4, 0.9),
    box(47.5, 4, 1),
    box(55, 4, 1),
    // Too high for a leap: kick off the wall.
    box(66, 3, 2.2),
    // Slip, leap, slip in quick succession.
    lowGap(76, 2),
    box(81, 0.6, 0.5),
    lowGap(86, 2),
    // A curtain to climb, then a long shelf and a gap made for a pounce.
    { ...box(96, 2, 3.2), clingable: true },
    box(98, 6, 2),
    box(108.5, 4.5, 2),
    // Three quick leaps.
    box(121, 0.6, 0.5),
    box(126, 0.6, 0.5),
    box(131, 0.6, 0.5),
    lowGap(139, 5),
    // Stairs, then a long way down.
    box(151, 3, 1),
    box(156, 3, 1.9),
    box(161, 3, 2.8),
    box(170, 6, 1.2),
    lowGap(182, 2),
    box(189, 0.6, 0.4),
  ],
  dotRoute: [],
};
