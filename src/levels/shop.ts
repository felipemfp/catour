import type { Level } from "../game/types";
import { block, drape, low, plank, route } from "./blocks";

const LENGTH = 420;

/** Between the shelves of a corner shop. Slip and leap in quick turns. */
export const shop: Level = {
  id: "shop-1",
  length: LENGTH,
  solids: [
    // Fruit and vegetables.
    block(14, 0.8, 0.4),
    low(23, 1.6),
    block(29.5, 0.7, 0.45),
    low(38, 1.6),
    block(44.5, 0.7, 0.45),
    block(53, 4, 0.8),
    // Tins: under one rack, over the pile, under the next.
    low(66, 2),
    block(72.5, 0.6, 0.5),
    low(78.5, 2),
    // Up on the shelves, where the dot goes.
    drape(108),
    plank(108.8, 116, 2.8),
    low(112, 2, 0, 1.2),
    plank(118.6, 126, 2.8),
    // Freezers.
    block(146, 5, 0.85),
    low(157, 1.6),
    block(165, 5, 0.85),
    block(184, 2.5, 1.9),
    // A long tunnel under the pallets.
    low(198, 5),
    block(210, 0.7, 0.45),
    low(216, 2),
    // Shelves again.
    drape(232),
    plank(232.8, 240, 2.8),
    plank(242.6, 250, 2.8),
    low(245, 2, 0, 1.4),
    plank(252.6, 259, 2.8),
    // Drinks: tight turns.
    low(270, 1.6),
    block(276, 0.6, 0.45),
    low(284, 1.6),
    block(291, 0.6, 0.45),
    block(304, 3, 1),
    block(312, 3, 1.9),
    // The last racks.
    low(327, 2.4),
    block(339, 3, 1.9),
    // The tills.
    block(356, 3, 0.75),
    low(365, 1.4),
    block(373, 3, 0.75),
    low(382, 1.4),
    low(396, 1.6),
    block(406, 0.7, 0.45),
  ],
  dotRoute: route(LENGTH, [0, 0.15], [107, 2.95], [127, 0.15], [231, 2.95], [260, 0.15]),
};
