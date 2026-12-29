import type { Level, Solid, Vacuum } from "../game/types";
import { block, drape, low, plank, route } from "./blocks";

const LENGTH = 455;
const vacuum = (x: number, to: number): Vacuum => ({ x, y: 0, w: 1.8, h: 0.22, to });
/** Over the vacuum: leap. A cat on the floor runs under it. */
const bar = (x: number, w = 0.5): Solid => ({ x, y: 0.35, w, h: 0.45 });
/** Duck. A cat on the floor runs under it as well. */
const beam = (x: number, w = 1.2): Solid => ({ x, y: 0.42, w, h: 2.4 });

/** The flat next door has robot vacuums. Land on one, ride it, and mind the furniture. */
export const neighbour: Level = {
  id: "neighbour-1",
  length: LENGTH,
  solids: [
    block(14, 0.7, 0.4),
    // The first ride: one thing to leap, one to duck.
    bar(48),
    beam(64),
    drape(94),
    plank(94.8, 102, 2.8),
    block(100, 0.7, 0.45),
    plank(104.6, 111, 2.8),
    // The second ride.
    bar(140),
    beam(152),
    bar(165),
    beam(177),
    // On foot, with the dot upstairs.
    drape(203),
    plank(203.8, 211, 2.8),
    plank(213.6, 221, 2.8),
    block(218, 0.7, 0.45),
    block(233, 3, 1.9),
    // The third ride, quicker.
    bar(262),
    bar(271),
    beam(281, 3),
    bar(293),
    beam(302),
    block(327, 4, 0.8),
    low(338, 1.6),
    // The last ride.
    beam(364),
    bar(373),
    beam(382),
    bar(391),
    bar(400),
    block(419, 0.7, 0.4),
    low(431, 1.6),
    block(441, 0.7, 0.45),
  ],
  vacuums: [vacuum(28, 80), vacuum(124, 188), vacuum(247, 315), vacuum(350, 408)],
  dotRoute: route(
    LENGTH,
    // After the first ride it runs so high that only a leap reaches it. On the third it passes over the furniture
    // that the cat ducks under, or a run without any detour would catch it there.
    [0, 0.15], [30, 0.4], [82, 0.15], [93, 2.95], [112, 0.15], [126, 1.5], [190, 0.15], [202, 2.95], [222, 0.15], [249, 1.7], [317, 0.15], [352, 1.5], [410, 0.15],
  ),
};
