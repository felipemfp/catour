import type { Level } from "../game/types";
import { indoors } from "../render/apartment";
import { nextDoor } from "../render/nextdoor";
import { overTheRoofs } from "../render/rooftops";
import { inTheShop } from "../render/shop";
import { upTheStairs } from "../render/stairwell";
import type { Scenery } from "../render/scenery";
import { apartment, ROOMS } from "./apartment";
import { neighbour } from "./neighbour";
import { rooftops } from "./rooftops";
import { shop } from "./shop";
import { stairwell } from "./stairwell";

export interface Choice {
  level: Level;
  name: string;
  /** What is special about it, in a few words. */
  about: string;
  scenery: Scenery;
  /** False while it is still plain boxes. */
  drawn: boolean;
}

/** Every level, in the order of the menu. */
export const CHOICES: readonly Choice[] = [
  { level: apartment, name: "Apartment", about: "Where it began", scenery: indoors(ROOMS), drawn: true },
  { level: rooftops, name: "Rooftops", about: "Sprint, then leap the gaps", scenery: overTheRoofs(rooftops.solids), drawn: true },
  { level: stairwell, name: "Stairwell", about: "Kick and claw your way up", scenery: upTheStairs(stairwell), drawn: true },
  { level: shop, name: "Corner shop", about: "Slip, leap, slip again", scenery: inTheShop, drawn: true },
  { level: neighbour, name: "Next door", about: "Ride the robot vacuums", scenery: nextDoor(neighbour), drawn: true },
];

/** The levels to choose from at an address. The live site shows none that is still plain boxes. */
export const offered = (host: string): readonly Choice[] => CHOICES.filter((c) => c.drawn || !host.startsWith("catour."));
