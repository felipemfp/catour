import type { Level, Solid } from "../game/types";
import type { RoofLook, RoofThing } from "../render/rooftops";
import { block, drape, ground, low, plank, route } from "./blocks";

/** Height of the roofs above the low ones between them. Too high for a leap alone. */
const ROOF = 1.9;
const LENGTH = 425;
const as = (look: RoofLook, solid: Solid): RoofThing => ({ ...solid, look });

/** Across the roofs. The wide gaps need a leap out of a sprint; below them a slower way goes on. */
export const rooftops: Level = {
  id: "rooftops-1",
  length: LENGTH,
  solids: [
    // Balconies.
    as("planter", block(15, 0.7, 0.4)),
    as("skylight", block(24, 3, 0.6)),
    as("sign", low(35, 1.8)),
    as("vent", block(45, 0.7, 0.5)),
    // The first roofs, with one wide gap after a long run-up.
    as("parapet", block(56, 5, 1)),
    as("roof", ground(65, 88.3, ROOF)),
    as("chimney", block(74, 0.6, 0.4, ROOF)),
    as("roof", ground(93.8, 112, ROOF)),
    as("tank", low(101, 1.6, ROOF)),
    as("roof", ground(115.6, 130, ROOF)),
    // Washing lines. The dot runs over the planks, the fast way below them.
    as("sheet", drape(143)),
    as("plank", plank(143.8, 152, 2.8)),
    as("plank", plank(157.4, 167, 2.8)),
    as("aircon", block(161, 0.7, 0.45)),
    as("plank", plank(172.4, 180, 2.8)),
    as("chimney", block(190, 0.7, 0.5)),
    as("sheet", drape(199)),
    as("plank", plank(199.8, 208, 2.8)),
    as("plank", plank(213.4, 222, 2.8)),
    as("duct", low(214, 2, 0, 1.4)),
    // Water tanks and pipes.
    as("hut", block(234, 3, 2)),
    as("sign", low(247, 2.4)),
    as("vent", block(254, 0.6, 0.45)),
    as("tank", low(262, 1.6)),
    as("hut", block(272, 3, 2.1)),
    as("duct", low(286, 2)),
    // Three wide gaps in a row: the sprint has to be back in time.
    as("parapet", block(296, 4, 1)),
    as("roof", ground(304, 320.3, ROOF)),
    as("roof", ground(325.8, 338.3, ROOF)),
    as("roof", ground(343.8, 355.8, ROOF)),
    as("roof", ground(361.3, 374, ROOF)),
    as("planter", block(368, 0.6, 0.35, ROOF)),
    as("roof", ground(377.4, LENGTH + 40, ROOF)),
    as("tank", low(387, 1.6, ROOF)),
    as("aircon", block(400, 0.7, 0.45, ROOF)),
    as("sign", low(410, 1.6, ROOF)),
  ],
  dotRoute: route(
    LENGTH,
    // On the roofs it runs so high that only a leap reaches it.
    [0, 0.15], [66, ROOF + 1], [131, 0.15],
    [142, 2.95], [181, 0.15], [198, 2.95], [223, 0.15],
    [305, ROOF + 1], [376, ROOF + 0.15],
  ),
};
