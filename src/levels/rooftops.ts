import type { Level } from "../game/types";
import { block, drape, ground, low, plank, route } from "./blocks";

/** Height of the roofs above the low ones between them. Too high for a leap alone. */
const ROOF = 1.9;
const LENGTH = 425;

/** Across the roofs. The wide gaps need a leap out of a sprint; below them a slower way goes on. */
export const rooftops: Level = {
  id: "rooftops-1",
  length: LENGTH,
  solids: [
    // Balconies.
    block(15, 0.7, 0.4),
    block(24, 3, 0.6),
    low(35, 1.8),
    block(45, 0.7, 0.5),
    // The first roofs, with one wide gap after a long run-up.
    block(56, 5, 1),
    ground(65, 88.3, ROOF),
    block(74, 0.6, 0.4, ROOF),
    ground(93.8, 112, ROOF),
    low(101, 1.6, ROOF),
    ground(115.6, 130, ROOF),
    // Washing lines. The dot runs over the planks, the fast way below them.
    drape(143),
    plank(143.8, 152, 2.8),
    plank(157.4, 167, 2.8),
    block(161, 0.7, 0.45),
    plank(172.4, 180, 2.8),
    block(190, 0.7, 0.5),
    drape(199),
    plank(199.8, 208, 2.8),
    plank(213.4, 222, 2.8),
    low(214, 2, 0, 1.4),
    // Water tanks and pipes.
    block(234, 3, 2),
    low(247, 2.4),
    block(254, 0.6, 0.45),
    low(262, 1.6),
    block(272, 3, 2.1),
    low(286, 2),
    // Three wide gaps in a row: the sprint has to be back in time.
    block(296, 4, 1),
    ground(304, 320.3, ROOF),
    ground(325.8, 338.3, ROOF),
    ground(343.8, 355.8, ROOF),
    ground(361.3, 374, ROOF),
    block(368, 0.6, 0.35, ROOF),
    ground(377.4, LENGTH + 40, ROOF),
    low(387, 1.6, ROOF),
    block(400, 0.7, 0.45, ROOF),
    low(410, 1.6, ROOF),
  ],
  dotRoute: route(
    LENGTH,
    // On the roofs it runs so high that only a leap reaches it.
    [0, 0.15], [66, ROOF + 1], [131, 0.15],
    [142, 2.95], [181, 0.15], [198, 2.95], [223, 0.15],
    [305, ROOF + 1], [376, ROOF + 0.15],
  ),
};
