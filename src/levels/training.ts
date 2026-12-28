import type { Lesson, Tip } from "../game/coach";
import type { Level } from "../game/types";
import type { Furniture } from "./apartment";

const on = (look: Furniture["look"], x: number, w: number, h: number): Furniture => ({ look, x, y: 0, w, h });

const COATS = 76;
const CURTAIN = 96;
const BENCH = 124;
const DOT_FROM = BENCH + 18;
const LENGTH = DOT_FROM + 50;

/** Teaches every move once, then the dot. It has no leaderboard. */
export const training: Level & {
  solids: Furniture[];
  lessons: Lesson[];
  tips: Tip[];
  /** Where something stands that the player gets past without help. */
  practice: number[];
} = {
  id: "training",
  length: LENGTH,
  solids: [
    on("stool", 16, 0.7, 0.4),
    on("basket", 28, 0.7, 0.35),
    { look: "cabinet", x: 44, y: 0.2, w: 1.8, h: 9 },
    on("boxes", 59, 3, 1.9),
    // The same coats and shelf as in the apartment.
    { look: "coats", x: COATS, y: 1, w: 0.8, h: 1.8, clingable: true },
    { look: "shelf", x: COATS + 0.8, y: 2.7, w: 4, h: 0.1 },
    // The same curtain and dresser as in the living room.
    { ...on("curtain", CURTAIN, 0.5, 2.6), clingable: true },
    on("dresser", CURTAIN + 0.5, 4, 1.7),
    on("bench", BENCH, 3.6, 0.45),
  ],
  dotRoute: [{ x: DOT_FROM, y: 1.3 }, { x: LENGTH, y: 1.3 }],
  practice: [28, CURTAIN],
  lessons: [
    { move: "leap", title: "Leap", at: 14.2, phase: "run" },
    { move: "slip", title: "Slip under", at: 42.6, phase: "run" },
    { move: "leap", title: "Too high? Leap at it", at: 56.8, phase: "run" },
    { move: "leap", title: "Leap again off the wall", at: 57, phase: "wall", after: 6 },
    // Holding on before every leap works from any distance and leaves a second to react.
    { move: "leap", title: "Leap at the purple coats", at: COATS - 2.2, phase: "run" },
    { move: "claw", title: "Purple: hold on with your claws", at: COATS - 2, phase: "wall", after: 6 },
    { move: "leap", title: "Now leap up", at: COATS - 1.9, phase: "cling", after: 20 },
    { move: "claw", title: "Hold on again", at: COATS - 1.8, phase: "wall", after: 6 },
    { move: "leap", title: "And leap over the top", at: COATS - 1.7, phase: "cling", after: 20 },
    { move: "pounce", title: "Sprint", at: BENCH - 4, phase: "run" },
    { move: "leap", title: "Leap while sprinting: it goes further", at: BENCH - 3, phase: "pounce", after: 14 },
    // The leap takes about as long as the dot needs to come within reach.
    { move: "leap", title: "Leap to catch the dot", at: DOT_FROM, phase: "run", dotAt: 0.75 },
  ],
  tips: [
    { from: 0, to: 12, text: "The cat runs by itself. You choose the moves." },
    { from: 18, to: 29, text: "Your turn: leap over the basket." },
    { from: 63, to: 72, text: "The cat can climb anything purple." },
    { from: 78, to: CURTAIN, text: "Your turn, the curtain. Each time you touch purple: claw, then leap." },
    { from: BENCH + 5, to: DOT_FROM + 40, text: "The red dot runs ahead. Keep running and it comes closer." },
  ],
};
