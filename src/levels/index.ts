import type { Level } from "../game/types";
import type { Room } from "../render/apartment";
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
  /** The rooms behind it. None is outdoors. */
  rooms: readonly Room[];
}

/** Every level a player can choose, in this order. */
export const CHOICES: readonly Choice[] = [
  { level: apartment, name: "Apartment", about: "Where it began", rooms: ROOMS },
  { level: rooftops, name: "Rooftops", about: "Sprint, then leap the gaps", rooms: [] },
  { level: stairwell, name: "Stairwell", about: "Kick and claw your way up", rooms: [{ name: "hallway", from: 0 }] },
  { level: shop, name: "Corner shop", about: "Slip, leap, slip again", rooms: [{ name: "kitchen", from: 0 }] },
  { level: neighbour, name: "Next door", about: "Ride the robot vacuums", rooms: [{ name: "study", from: 0 }] },
];
