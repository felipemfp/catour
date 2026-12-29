import type { Level, Solid } from "../game/types";
import { DECOR, DETAIL, dice, EDGE, fillSolid, FLOOR, FOLD, LAMP, lightSolid, pen, SOLID, type Box, type Scenery, type View } from "./scenery";

/** What a solid is, so that it can be drawn. The simulation ignores `look` and `from`. */
export type StairLook =
  | "floor" | "rug" | "board" | "planter" | "parcels" | "bottles" | "suitcase"
  | "letterboxes" | "piano" | "cupboard" | "meters" | "bookcase";
export interface StairThing extends Solid {
  look: StairLook;
  /** For a floor: how high the floor before it is. */
  from?: number;
}

const WALL = "#6466a6";
/** The other side of the stairwell: its floors and stairs, what hangs there, and its railings. */
const [SHADE, DEEP, RAIL] = ["#585a98", "#4c4e89", "#4f518f"];
/** Lit, but pale: it can come as low as the cat, and must not look like something in the way. */
const DIM = "#7276b8";
/** Pieces of wall on this side. Doors and pictures need something to hang on. */
const NEAR_WALL = "#5557a0";
/** The other side is further away, so it moves slower, also upwards. */
const FAR = 0.55;
/** From one floor to the next, on the other side and inside the house. */
const STOREY = 3.3;
const BAY = 4.6;
const STOREYS = 5;
/** How thick a floor of the gallery is. It hangs below its storey. */
const SLAB = 0.3;

function drawFarSide(ctx: CanvasRenderingContext2D, view: View): void {
  const { left, scale, width, pixels } = view;
  const camera = (view.py(0) - pixels) / scale + 1;
  const shift = left * FAR;
  const py = (y: number) => pixels - (y - camera * FAR + 1) * scale;
  const at = (x: number) => (x - shift) * scale;
  const box: Box = (x, y, w, h) => ctx.fillRect(at(x), py(y + h), w * scale, h * scale);
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, width, pixels);
  const first = Math.floor(shift / BAY) - 1;
  const last = Math.ceil((shift + width / scale) / BAY);
  const lowest = Math.max(0, Math.floor((camera * FAR - 1) / STOREY));
  for (let storey = lowest; storey < STOREYS && storey * STOREY - SLAB < camera * FAR + 5; storey++) {
    const y = storey * STOREY;
    for (let i = first; i <= last; i++) drawBay(ctx, box, i, storey, i * BAY, y, at, py, scale);
    // The gallery in front of them.
    ctx.fillStyle = SHADE;
    ctx.fillRect(0, py(y), width, SLAB * scale);
    ctx.fillStyle = RAIL;
    ctx.fillRect(0, py(y + 0.82), width, 0.07 * scale);
    for (let x = Math.floor(shift / 0.46) * 0.46; x < shift + width / scale; x += 0.46) box(x, y, 0.05, 0.8);
  }
  // Under the roof.
  const roof = py(STOREYS * STOREY - SLAB);
  if (roof <= 0) return;
  ctx.fillStyle = SHADE;
  ctx.fillRect(0, 0, width, roof);
  ctx.fillStyle = DEEP;
  ctx.fillRect(0, roof - 0.12 * scale, width, 0.12 * scale);
}

/** One piece of the far wall: a door, a window, stairs to the next floor, or the number of the floor. */
function drawBay(ctx: CanvasRenderingContext2D, box: Box, i: number, storey: number, x: number, y: number, at: (x: number) => number, py: (y: number) => number, scale: number): void {
  const kind = (((i + storey * 2) % 4) + 4) % 4;
  if (kind === 0) { // a tall window
    ctx.fillStyle = "#93a7e6";
    box(x + 1.1, y + 0.7, 1.9, 2.1);
    ctx.fillStyle = "#7489cd";
    for (let k = 0; k < 4; k++) box(x + 1.1 + k * 0.475, y + 0.7, k < 3 ? 0.5 : 0.475, 0.55 + dice(i * 4 + k, storey, 7) / 10);
    ctx.fillStyle = "#fbfcff";
    for (let k = 0; k < 3; k++) box(x + 1.25 + k * 0.6, y + 2 + dice(i + k, 5 + storey, 6) / 10, 0.035, 0.035);
    ctx.fillStyle = DEEP;
    box(x + 1, y + 2.8, 2.1, 0.09);
    box(x + 1, y + 0.62, 2.1, 0.09);
    for (const bar of [1, 2.02, 3.01]) box(x + bar, y + 0.65, 0.09, 2.2);
    box(x + 1, y + 2, 2.1, 0.06);
  } else if (kind === 2) { // the front door of a flat
    ctx.fillStyle = DEEP;
    box(x + 1.4, y, 1.15, 2.35);
    ctx.fillStyle = SHADE;
    box(x + 1.52, y, 0.91, 1.95);
    ctx.fillStyle = dice(i, 70 + storey, 3) ? SHADE : "#8d91cf";
    box(x + 1.52, y + 2.03, 0.91, 0.22);
    ctx.fillStyle = DEEP;
    box(x + 1.65, y + 1.05, 0.65, 0.7);
    box(x + 1.65, y + 0.2, 0.65, 0.65);
  } else if (kind === 1) { // stairs
    ctx.fillStyle = SHADE;
    ctx.beginPath();
    ctx.moveTo(at(x + 0.1), py(y));
    for (let k = 0; k < 10; k++) {
      ctx.lineTo(at(x + 0.1 + k * 0.42), py(y + (k + 1) * 0.33));
      ctx.lineTo(at(x + 0.1 + (k + 1) * 0.42), py(y + (k + 1) * 0.33));
    }
    ctx.lineTo(at(x + 4.3), py(y + STOREY - 0.45));
    ctx.lineTo(at(x + 0.75), py(y));
    ctx.fill();
    ctx.strokeStyle = RAIL;
    ctx.lineWidth = 0.06 * scale;
    ctx.beginPath();
    ctx.moveTo(at(x + 0.2), py(y + 1.1));
    ctx.lineTo(at(x + 4.2), py(y + 1.1 + STOREY - 0.3));
    for (let k = 0; k < 9; k++) {
      ctx.moveTo(at(x + 0.4 + k * 0.42), py(y + 0.33 * (k + 1)));
      ctx.lineTo(at(x + 0.4 + k * 0.42), py(y + 1.26 + k * 0.315));
    }
    ctx.stroke();
  } else { // which floor this is
    ctx.fillStyle = DIM;
    ctx.font = `700 ${1.7 * scale}px "Chakra Petch", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(String(storey + 1), at(x + 2.2), py(y + 1.05));
  }
}

/** What stands or hangs along the way only for the looks. */
interface Extra { x: number; y: number; kind: (typeof EXTRAS)[number] }
/** In this order, with nothing in between. */
const EXTRAS = ["door", "", "pictures", "bicycle", "notices", "", "pictures", ""] as const;
/** Something every few metres on each floor, but not near its ends, where the cat lands or meets a wall, nor where an obstacle
 * or the way out is. */
function extras(solids: readonly StairThing[], length: number): Extra[] {
  const floors: Solid[] = [{ x: -30, y: 0, w: 30 + solids.find((o) => o.look === "floor")!.x, h: 0 }, ...solids.filter((o) => o.look === "floor")];
  const obstacles = solids.filter((o) => o.look !== "floor");
  const found: Extra[] = [];
  const last = Math.max(...floors.map((floor) => floor.h));
  for (const floor of floors) {
    for (let x = floor.x + 2.6; x + 2.7 < floor.x + floor.w; x += 4.7) {
      if (floor.h === last && x > length - 10 && x < length + 9) continue;
      if (obstacles.some((o) => o.y < floor.h + 2.5 && o.y + o.h > floor.h && o.x < x + 1.9 && o.x + o.w > x - 0.5)) continue;
      found.push({ x, y: floor.h, kind: EXTRAS[found.length % EXTRAS.length]! });
    }
  }
  return found;
}

function drawExtra(ctx: CanvasRenderingContext2D, { x, y, kind }: Extra, view: View): void {
  const { box, disc } = pen(ctx, { x, y, w: 0, h: 0 }, view);
  const { px, py, scale } = view;
  if (!kind) return;
  // A piece of wall, up to beyond the top of the screen.
  ctx.fillStyle = NEAR_WALL;
  box(-0.45, 0, 2, 9);
  ctx.fillStyle = DEEP;
  box(-0.45, 0, 0.06, 9);
  box(1.49, 0, 0.06, 9);
  box(-0.45, 0, 2, 0.16);
  ctx.fillStyle = ctx.strokeStyle = DECOR;
  if (kind === "door") { // the door of a flat
    box(0, 0, 0.08, 2.15);
    box(1.02, 0, 0.08, 2.15);
    box(0, 2.1, 1.1, 0.09);
    box(0.14, 0, 0.82, 2.04);
    ctx.fillStyle = "#4a589a";
    box(0.25, 1.1, 0.6, 0.72);
    box(0.25, 0.22, 0.6, 0.68);
    disc(0.87, 1, 0.04);
  } else if (kind === "bicycle") { // hung up, out of the way of the cat
    const [bx, by] = [x - 0.22, y + 1.3];
    box(0.5, 2.15, 0.06, 0.2);
    box(0.2, 2.3, 0.7, 0.05);
    ctx.lineWidth = 0.05 * scale;
    ctx.beginPath();
    for (const wheel of [0.3, 1.3]) {
      ctx.moveTo(px(bx + wheel + 0.29), py(by + 0.31));
      ctx.arc(px(bx + wheel), py(by + 0.31), 0.29 * scale, 0, Math.PI * 2);
    }
    for (const [a, b, c, d] of [[0.3, 0.31, 0.55, 0.75], [0.55, 0.75, 1.1, 0.78], [0.55, 0.75, 0.72, 0.31], [0.72, 0.31, 1.1, 0.78], [0.3, 0.31, 0.72, 0.31], [1.3, 0.31, 1.05, 0.98], [1.05, 0.98, 1.22, 1], [0.55, 0.75, 0.51, 0.88], [0.4, 0.89, 0.64, 0.89]] as const) {
      ctx.moveTo(px(bx + a), py(by + b));
      ctx.lineTo(px(bx + c), py(by + d));
    }
    ctx.stroke();
  } else if (kind === "notices") {
    box(0, 1.2, 1.1, 0.85);
    ctx.fillStyle = "#7f8fd0";
    box(0.1, 1.62, 0.26, 0.32);
    box(0.45, 1.5, 0.2, 0.42);
    box(0.75, 1.66, 0.25, 0.26);
    box(0.14, 1.3, 0.3, 0.2);
    box(0.72, 1.3, 0.2, 0.25);
  } else { // pictures, hung the way people do on stairs, and a lamp above them
    box(0.05, 2.3, 0.3, 0.05);
    box(0.17, 2.05, 0.06, 0.25);
    ctx.fillStyle = LAMP;
    box(0.1, 2.35, 0.2, 0.2);
    ctx.fillStyle = DECOR;
    box(0.05, 2.55, 0.3, 0.05);
    for (const [k, [w, h]] of [[0.34, 0.44], [0.42, 0.32], [0.3, 0.4]].entries()) {
      box(k * 0.42 - 0.1, 0.95 + k * 0.3, w!, h!);
      ctx.fillStyle = "#6f7fc4";
      box(k * 0.42 - 0.04, 1.01 + k * 0.3, w! - 0.12, h! - 0.12);
      ctx.fillStyle = DECOR;
    }
  }
}

function drawGroundFloor(ctx: CanvasRenderingContext2D, view: View, things: readonly Extra[]): void {
  for (const thing of things) if (thing.x > view.left - 2 && thing.x < view.right + 1) drawExtra(ctx, thing, view);
  const { px, py, left, right, scale, width, pixels } = view;
  if (py(0) >= pixels) return;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = "#1a2142"; // tiles
  for (let i = Math.floor(left / 0.5); i * 0.5 < right; i++) {
    for (let k = 0; k < 2; k++) if ((i + k) % 2 === 0) ctx.fillRect(px(i * 0.5), py(-0.12 - k * 0.42), 0.5 * scale, 0.42 * scale);
  }
  ctx.fillStyle = EDGE;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

/** The way out onto the roof, wide open, with the moon behind it. */
function drawWayOut(ctx: CanvasRenderingContext2D, view: View, x: number, floor: number): void {
  if (x - 5 > view.right) return;
  const { px, py, scale } = view;
  const { box, disc } = pen(ctx, { x: x - 1.5, y: floor, w: 0, h: 0 }, view);
  const wide = 3.6;
  // The end wall of the attic, to beyond the screen, and a beam of the roof.
  ctx.fillStyle = NEAR_WALL;
  box(-1.4, 0, 60, 9);
  ctx.fillStyle = DEEP;
  box(-1.4, 0, 0.08, 9);
  box(-1.4, 0, 60, 0.16);
  box(-1.4, 2.72, 60, 0.1);
  const arch = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(px(x - 1.5 - grow), py(floor));
    ctx.lineTo(px(x - 1.5 - grow), py(floor + 1.3));
    ctx.ellipse(px(x - 1.5 + wide / 2), py(floor + 1.3), (wide / 2 + grow) * scale, (1.05 + grow) * scale, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(px(x - 1.5 + wide + grow), py(floor));
    ctx.fill();
  };
  ctx.fillStyle = DECOR;
  arch(0.18);
  const light = ctx.createLinearGradient(0, py(floor + 2.4), 0, py(floor));
  light.addColorStop(0, "#a9bdf6");
  light.addColorStop(1, "#f4f7ff");
  ctx.fillStyle = light;
  arch(0);
  ctx.fillStyle = "#fff";
  disc(wide * 0.66, 1.45, 0.55);
  ctx.fillStyle = "#8ea1e0"; // the roofs outside
  for (let k = 0; k < 6; k++) box(k * 0.6, 0, k < 5 ? 0.63 : 0.6, 0.18 + dice(k, 90, 5) / 14);
  ctx.fillStyle = DECOR;
  for (const door of [-0.85, wide + 0.18]) { // both wings, opened to the sides
    box(door, 0, 0.67, 1.75);
    ctx.fillStyle = "#4a589a";
    box(door + 0.12, 0.2, 0.43, 0.6);
    box(door + 0.12, 0.95, 0.43, 0.6);
    ctx.fillStyle = DECOR;
  }
}

function drawBehind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, round, shape } = pen(ctx, o, view);
  ctx.fillStyle = SOLID;
  // Or the wall shines through where two floors meet, as a thin line that flickers.
  const { from } = o as StairThing;
  if (from) box(-0.1, 0, 0.2, from - 0.05);
  ctx.fillStyle = ctx.strokeStyle = DECOR;
  ctx.lineWidth = 0.05 * view.scale;
  const legs = () => { for (const x of [0.1, w - 0.2]) box(x, -0.2, 0.1, 0.25); };
  switch ((o as StairThing).look) {
    case "planter":
      for (let i = 0; i < 5; i++) {
        const x = (w * (i + 0.5)) / 5;
        shape(x - 0.05, h, x + (i - 2) * 0.12 - 0.1, h + 0.3 + (i % 2) * 0.18, x + 0.07, h);
      }
      break;
    case "suitcase": box(w / 2 - 0.14, h, 0.04, 0.1); box(w / 2 + 0.1, h, 0.04, 0.1); box(w / 2 - 0.14, h + 0.08, 0.28, 0.04); break;
    case "bottles": for (let i = 0; i < 4; i++) box(0.1 + i * 0.15, h, 0.06, 0.13); break;
    case "letterboxes": case "meters": case "bookcase": case "cupboard": legs(); break;
    case "piano": legs(); box(w * 0.3, h, 0.05, 0.28); box(w * 0.3 - 0.06, h + 0.24, 0.17, 0.1); round(w * 0.62, h, 0.3, 0.16, 0.05); break;
    case "board": // the painters' scaffold
      for (const x of [0.15, w - 0.25]) box(x, -2.7, 0.08, 2.7);
      line(0.2, -2.6, w - 0.2, -0.1);
      line(0.2, -0.1, w - 0.2, -2.6);
      box(w * 0.55 + 0.13, -0.3, 0.03, 0.3); // a bucket of paint
      box(w * 0.55, -0.62, 0.3, 0.28);
      box(w * 0.55 - 0.03, -0.36, 0.36, 0.05);
      break;
    case "rug": if (o.y > 0 && h < 1.9) box(-0.15, h, w + 0.3, 0.05); break;
  }
}

/** The house below a floor, cut open: storey by storey, with the doors and windows of the flats. */
function drawHouse(ctx: CanvasRenderingContext2D, o: StairThing, view: View): void {
  const { box } = pen(ctx, { ...o, x: 0, y: 0 }, view);
  const bottom = (view.py(0) - view.pixels) / view.scale;
  const from = Math.max(o.x, view.left - 2);
  const to = Math.min(o.x + o.w, view.right + 2);
  const top = o.h - 0.42;
  ctx.fillStyle = DETAIL;
  box(o.x, o.h - 0.24, o.w, 0.05);
  for (let k = Math.max(0, Math.floor(bottom / STOREY)); k * STOREY < top; k++) {
    const y = k * STOREY;
    ctx.fillStyle = "#1c2344";
    if (k) box(o.x, y - 0.24, o.w, 0.24);
    for (let i = Math.ceil((from - 0.2) / 2.3); i * 2.3 + 1.2 < to; i++) {
      const x = i * 2.3;
      if (x < o.x + 0.2) continue;
      const kind = dice(i, 80 + k, 5);
      if (kind < 2 && y + 2.3 < top) { // a door
        ctx.fillStyle = DETAIL;
        box(x, y, 0.95, 2);
        ctx.fillStyle = SOLID;
        box(x + 0.07, y, 0.81, 1.93);
        ctx.fillStyle = "#1c2344";
        box(x + 0.17, y + 1, 0.61, 0.75);
        box(x + 0.17, y + 0.2, 0.61, 0.6);
        ctx.fillStyle = kind ? DETAIL : LAMP;
        box(x, y + 2.08, 0.95, 0.18);
      } else if (kind < 4 && y + 2.1 < top) { // a window
        ctx.fillStyle = kind === 2 && dice(i, 85 + k, 2) ? LAMP : DETAIL;
        box(x, y + 0.95, 0.9, 1.05);
        ctx.fillStyle = SOLID;
        box(x + 0.42, y + 0.95, 0.06, 1.05);
        box(x, y + 1.6, 0.9, 0.05);
      } else { // bare bricks
        ctx.fillStyle = "#1c2344";
        for (let b = 0; b < 7; b++) {
          const up = y + 0.3 + dice(i * 7 + b, 88 + k, 9) * 0.22;
          const along = x + 0.1 + (b % 4) * 0.42 + (b % 2) * 0.1;
          if (up + 0.1 < top && along + 0.32 < o.x + o.w) box(along, up, 0.32, 0.1);
        }
      }
    }
  }
  // Moonlight on the top, and on the wall that the cat runs into.
  ctx.fillStyle = EDGE;
  box(o.x, o.h - 0.03, o.w, 0.03);
  ctx.globalAlpha = 0.6;
  box(o.x, o.from ?? 0, 0.03, o.h - (o.from ?? 0));
  ctx.globalAlpha = 1;
}

function drawThing(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const thing = o as StairThing;
  const { w, h } = o;
  const { box, line, disc } = pen(ctx, o, view);
  fillSolid(ctx, o, view);
  switch (thing.look) {
    case "floor": return drawHouse(ctx, thing, view);
    case "planter": box(0, h - 0.13, w, 0.05); line(0.12, 0.03, 0.12, h - 0.13); line(w - 0.12, 0.03, w - 0.12, h - 0.13); break;
    case "parcels": line(0, h * 0.55, w, h * 0.55); line(w * 0.55, h * 0.55, w * 0.55, h); box(w * 0.4, 0, 0.12, h * 0.55); box(w * 0.2, h * 0.72, 0.1, 0.07); box(w * 0.72, h * 0.72, 0.1, 0.07); break;
    case "bottles": for (let i = 1; i < 4; i++) line((w * i) / 4, 0, (w * i) / 4, h); line(0, h * 0.4, w, h * 0.4); line(0, h * 0.7, w, h * 0.7); break;
    case "suitcase": for (const x of [0.13, w - 0.18]) box(x, 0, 0.05, h); box(w / 2 - 0.08, h - 0.12, 0.16, 0.06); disc(w / 2 + 0.05, h * 0.4, 0.05); break;
    case "letterboxes":
      for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
        const [x, y] = [0.1 + (i * (w - 0.2)) / 4, 0.14 + row * 0.38];
        box(x + 0.02, y, (w - 0.2) / 4 - 0.05, 0.32);
        ctx.fillStyle = SOLID;
        box(x + 0.07, y + 0.2, (w - 0.2) / 4 - 0.15, 0.045);
        ctx.fillStyle = DETAIL;
      }
      break;
    case "piano":
      line(0.06, 1.2, w - 0.06, 1.2);
      box(0.12, 1.32, w - 0.24, 0.05);
      ctx.fillStyle = "#c9d5fb";
      box(0.1, 0.86, w - 0.2, 0.13);
      ctx.fillStyle = SOLID;
      for (let x = 0.2; x < w - 0.2; x += 0.1) box(x, 0.91, 0.045, 0.08);
      ctx.fillStyle = DETAIL;
      box(0, 0.76, w, 0.05);
      for (const x of [w / 2 - 0.12, w / 2 + 0.06]) box(x, 0.06, 0.06, 0.1);
      break;
    case "cupboard": line(w / 2, 0.05, w / 2, h - 0.1); box(0, h - 0.12, w, 0.05); for (const x of [0.12, w / 2 + 0.1]) { line(x, 0.2, x + w / 2 - 0.22, 0.2); line(x, h - 0.28, x + w / 2 - 0.22, h - 0.28); } disc(w / 2 - 0.09, 0.85, 0.04); disc(w / 2 + 0.09, 0.85, 0.04); break;
    case "meters":
      for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
        const [x, y] = [w * (0.2 + i * 0.3), 0.55 + row * 0.7];
        disc(x, y, 0.19);
        ctx.fillStyle = SOLID;
        disc(x, y, 0.14);
        ctx.fillStyle = "#5ff2b0";
        if ((i + row) % 3 === 0) box(x - 0.02, y - 0.02, 0.04, 0.04);
        ctx.fillStyle = DETAIL;
        box(x - 0.14, y - 0.3, 0.28, 0.05);
      }
      break;
    case "bookcase":
      for (let row = 0; row < 4; row++) {
        const y = 0.08 + row * 0.41;
        box(0.05, y, w - 0.1, 0.04);
        for (let i = 0; 0.14 + i * 0.13 < w - 0.2; i++) if (dice(i, 95 + row, 6)) box(0.12 + i * 0.13, y + 0.04, 0.09, 0.2 + dice(i, 99 + row, 4) * 0.035);
      }
      break;
    case "rug":
      ctx.fillStyle = FOLD;
      box(0.05, 0, 0.04, h);
      box(w - 0.09, 0, 0.04, h);
      for (let y = 0.15; y < h - 0.32; y += 0.42) {
        box(0.14, y, w - 0.28, 0.05);
        box(w / 2 - 0.06, y + 0.17, 0.12, 0.12);
      }
      break;
  }
  lightSolid(ctx, o, view);
}

/** Inside a tall house, up its stairs. */
export function upTheStairs({ solids, length }: Pick<Level, "solids" | "length">): Scenery {
  const things = extras(solids as StairThing[], length);
  return {
    headroom: 1.8, // so that the boards are in view from the floor, and the floor from the boards
    background: drawFarSide,
    goal: drawWayOut,
    floor: (ctx, view) => drawGroundFloor(ctx, view, things),
    behind: drawBehind,
    solid: drawThing,
  };
}
