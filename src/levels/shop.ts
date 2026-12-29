import type { Level, Solid } from "../game/types";
import type { ShopLook, ShopThing } from "../render/shop";
import { block, drape, low, plank, route } from "./blocks";

const LENGTH = 420;
const as = (look: ShopLook, solid: Solid): ShopThing => ({ ...solid, look });

/** Between the shelves of a corner shop. Slip and leap in quick turns. */
export const shop: Level = {
  id: "shop-1",
  length: LENGTH,
  solids: [
    // Fruit and vegetables.
    as("crate", block(14, 0.8, 0.4)),
    as("bread", low(23, 1.6)),
    as("basket", block(29.5, 0.7, 0.45)),
    as("jars", low(38, 1.6)),
    as("crate", block(44.5, 0.7, 0.45)),
    as("stall", block(53, 4, 0.8)),
    // Tins: under one rack, over the pile, under the next.
    as("tins", low(66, 2)),
    as("cans", block(72.5, 0.6, 0.5)),
    as("cereal", low(78.5, 2)),
    // Up on the shelves, where the dot goes.
    as("banner", drape(108)),
    as("shelf", plank(108.8, 116, 2.8)),
    as("cart", low(112, 2, 0, 1.2)),
    as("shelf", plank(118.6, 126, 2.8)),
    // Freezers.
    as("freezer", block(146, 5, 0.85)),
    as("papers", low(157, 1.6)),
    as("freezer", block(165, 5, 0.85)),
    as("fridge", block(184, 2.5, 1.9)),
    // A long tunnel under the pallets.
    as("pallets", low(198, 5)),
    as("basket", block(210, 0.7, 0.45)),
    as("cereal", low(216, 2)),
    // Shelves again.
    as("banner", drape(232)),
    as("shelf", plank(232.8, 240, 2.8)),
    as("shelf", plank(242.6, 250, 2.8)),
    as("cart", low(245, 2, 0, 1.4)),
    as("shelf", plank(252.6, 259, 2.8)),
    // Drinks: tight turns.
    as("wine", low(270, 1.6)),
    as("sixpack", block(276, 0.6, 0.45)),
    as("water", low(284, 1.6)),
    as("cans", block(291, 0.6, 0.45)),
    as("deli", block(304, 3, 1)),
    as("fridge", block(312, 3, 1.9)),
    // The last racks.
    as("tins", low(327, 2.4)),
    as("oven", block(339, 3, 1.9)),
    // The tills.
    as("till", block(356, 3, 0.75)),
    as("papers", low(365, 1.4)),
    as("till", block(373, 3, 0.75)),
    as("sweets", low(382, 1.4)),
    as("bread", low(396, 1.6)),
    as("flowers", block(406, 0.7, 0.45)),
  ],
  dotRoute: route(LENGTH, [0, 0.15], [107, 2.95], [127, 0.15], [231, 2.95], [260, 0.15]),
};
