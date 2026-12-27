import type { Level, Point, Solid } from "../game/types";

export type Look =
  | "stool" | "sofa" | "cabinet" | "bookcase" | "shelf" | "basket" | "tv" | "curtain" | "dresser"
  | "wall" | "rack" | "table" | "drawers" | "boxes" | "nightstand" | "bed" | "wardrobe" | "chair"
  | "counter" | "fridge" | "stove" | "crate" | "armchair" | "bench" | "cupboard" | "coats" | "plant";

/** A solid that knows what it is, so that it can be drawn. The simulation ignores `look`. */
export interface Furniture extends Solid { look: Look }

/** Tall enough that nothing gets over it, and always taller than the screen. */
const TO_CEILING = 9;

const on = (look: Look, x: number, w: number, h: number): Furniture => ({ look, x, y: 0, w, h });
/** Stands on short legs. The cat slips under it. */
const onLegs = (look: Look, x: number, w: number): Furniture => ({ look, x, y: 0.2, w, h: TO_CEILING });
/** A wall between two rooms, with a cat flap at the bottom. */
const flap = (x: number): Furniture => onLegs("wall", x, 0.3);
const shelf = (x: number, y: number, w: number): Furniture => ({ look: "shelf", x, y, w, h: 0.1 });
/** Stands on a shelf, so that nobody can sprint along the high route. */
const plant = (x: number, y: number): Furniture => ({ look: "plant", x, y, w: 0.4, h: 0.35 });
const curtain = (x: number, h: number): Furniture => ({ ...on("curtain", x, 0.5, h), clingable: true });
/**
 * Hangs high enough to dash under. The cat can also leap at its face and climb up, which
 * costs about as much time as the catch waiting up there is worth.
 */
const cupboard = (x: number, w: number): Furniture => ({ look: "cupboard", x, y: 1, w, h: 1.2 });
/** The same, but too tall for one kick: the cat has to cling. */
const coats = (x: number): Furniture => ({ look: "coats", x, y: 1, w: 0.8, h: 1.8, clingable: true });
/** A long table: the fast way is over it. Below hangs a set of drawers to slip under. */
const table = (x: number, w: number): Furniture[] => [
  { look: "table", x, y: 0.85, w, h: 0.1 },
  { look: "drawers", x: x + w * 0.55, y: 0.2, w: 1.2, h: 0.65 },
];

const LOW = 0.15;
/** The dot's line, as flat stretches: from this x on, it runs at this height. */
function route(length: number, ...stretches: [x: number, y: number][]): Point[] {
  const points: Point[] = [];
  stretches.forEach(([x, y], i) => {
    points.push({ x, y });
    points.push({ x: (stretches[i + 1]?.[0] ?? length + 1) - 1, y });
  });
  return points;
}

export const ROOMS = [
  { name: "living room", from: 0 },
  { name: "hallway", from: 74 },
  { name: "bedroom", from: 168 },
  { name: "kitchen", from: 222 },
  { name: "study", from: 316 },
] as const;

const LENGTH = 440;

/** One flat at 3 a.m., from the living room to the study window. */
export const apartment: Level & { solids: Furniture[] } = {
  id: "apartment-1",
  length: LENGTH,
  solids: [
    // Living room.
    on("stool", 13, 0.7, 0.4),
    on("sofa", 21, 3.4, 0.75),
    onLegs("cabinet", 31, 1.8),
    on("basket", 40, 0.7, 0.35),
    on("tv", 47, 3, 0.55),
    curtain(60, 2.6),
    on("dresser", 60.5, 4, 1.7),
    flap(74),
    // Hallway.
    cupboard(84, 4),
    shelf(91, 2.1, 4),
    on("basket", 100, 0.7, 0.35),
    shelf(98, 2.1, 4),
    plant(100, 2.2),
    shelf(105, 2.1, 5),
    ...table(116, 12),
    coats(135),
    shelf(135.8, 2.7, 4),
    on("stool", 148, 0.6, 0.4),
    shelf(142.5, 2.7, 4),
    plant(144.5, 2.8),
    shelf(149, 2.7, 4),
    shelf(155.5, 2.7, 4),
    flap(168),
    // Bedroom.
    on("nightstand", 176, 0.7, 0.55),
    on("bed", 182, 5, 0.6),
    onLegs("wardrobe", 194, 2.2),
    on("boxes", 205, 3, 1),
    on("boxes", 210, 3, 1.9),
    flap(222),
    // Kitchen.
    cupboard(231, 4),
    on("chair", 246, 0.6, 0.45),
    shelf(238, 2.1, 5),
    shelf(245.5, 2.1, 5),
    plant(248, 2.2),
    shelf(253, 2.1, 3),
    on("counter", 263, 5, 0.9),
    on("fridge", 272, 1.4, 2.1),
    cupboard(284, 4),
    shelf(291, 2.1, 4),
    on("stove", 299, 2, 0.8),
    shelf(297.5, 2.1, 4),
    plant(299.5, 2.2),
    shelf(304, 2.1, 4),
    flap(316),
    // Study.
    ...table(325, 12),
    on("boxes", 345, 3, 1),
    on("boxes", 350, 3, 1.9),
    onLegs("cabinet", 364, 1.8),
    coats(377),
    shelf(377.8, 2.7, 4),
    on("stool", 390, 0.6, 0.4),
    shelf(384.5, 2.7, 4),
    plant(386.5, 2.8),
    shelf(391, 2.7, 4),
    shelf(397.5, 2.7, 4),
    on("armchair", 405, 1.6, 0.7),
    on("bench", 414, 2, 0.45),
    on("crate", 422, 0.6, 0.4),
    on("crate", 429, 0.6, 0.5),
  ],
  dotRoute: route(
    LENGTH,
    [0, LOW], [83, 2.6], [112, LOW], [134, 3.2], [161, LOW],
    [230, 2.6], [257, LOW], [283, 2.6], [310, LOW], [376, 3.2], [403, LOW],
  ),
};
