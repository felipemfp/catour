import type { Level, Solid } from "../game/types";
import { DECOR, DETAIL, dice, EDGE, fillSolid, FLOOR, FOLD, LAMP, lightSolid, pen, SOLID, type Box, type Scenery, type View } from "./scenery";

/** What a solid is, so that it can be drawn. The simulation ignores `look`. */
export type ShopLook =
  | "crate" | "basket" | "stall" | "cans" | "sixpack" | "flowers" // to leap over
  | "bread" | "jars" | "tins" | "cereal" | "papers" | "wine" | "water" | "sweets" | "cart" | "pallets" // to slip under
  | "freezer" | "deli" | "till" | "fridge" | "oven"
  | "banner" | "shelf";
export interface ShopThing extends Solid { look: ShopLook }

const WALL = "#4f71a2";
/** The shelves along the back wall, and what is on them. All pale, because it comes as low as the cat. */
const [BACK, BOARD] = ["#46669a", "#3e5c8e"];
const GOODS = ["#587db2", "#6086ba", "#527399", "#6a8abf"];
const COLD = "#86a9d8";
const CEILING = "#34507f";
/** Pillars along the back wall, and the front wall. */
const PILLAR = "#45629a";
/** Lines on dark things that need more than one shade. */
const [DIM, PALE] = ["#1d2549", "#46538c"];

/** The back wall is further away, so it moves slower, also upwards. */
const FAR = 0.55;
const BAY = 3.6;
const ROOF = 4.5;

type Bay = "window" | "shutter" | "news" | "fruit" | "tins" | "cold" | "cartons" | "bottles" | "loaves";
/** The departments: up to so many metres along the level, these come in turn along the back wall. */
const DEPARTMENTS: readonly [to: number, ...bays: Bay[]][] = [
  [62, "fruit", "window", "fruit"],
  [138, "tins", "tins", "window"],
  [190, "cold", "cold", "window"],
  [262, "cartons", "cartons", "window"],
  [318, "bottles", "cold", "bottles", "window"],
  [350, "loaves", "loaves", "window"],
  [Infinity, "shutter", "news"],
];
const bayAt = (i: number): Bay => {
  const [, ...bays] = DEPARTMENTS.find(([to]) => (i * BAY) / FAR < to)!;
  return bays[((i % bays.length) + bays.length) % bays.length]!;
};

function drawBackWall(ctx: CanvasRenderingContext2D, view: View): void {
  const { left, scale, width, pixels } = view;
  const camera = (view.py(0) - pixels) / scale + 1;
  const shift = left * FAR;
  // The wall moves by whole pixels as one piece. Otherwise small things on it would shimmer, and lines flicker where two pieces meet.
  const [across, up] = [Math.round(shift * scale), Math.round((camera * FAR - 1) * scale) + pixels];
  const at = (x: number) => Math.round(x * scale) - across;
  const py = (y: number) => up - Math.round(y * scale);
  const box: Box = (x, y, w, h) => ctx.fillRect(at(x), py(y + h), at(x + w) - at(x), py(y) - py(y + h));
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, width, pixels);
  const from = Math.floor(shift / BAY) - 1;
  const to = Math.ceil((shift + width / scale) / BAY);
  for (let i = from; i <= to; i++) drawBay(ctx, box, i, bayAt(i), at, py, scale);
  for (let i = from; i <= to; i++) if (i % 3 === 0) drawPillar(ctx, box, i, at, py, scale);
  // The ceiling, with lamps on wires. Few of them are on at night.
  ctx.fillStyle = CEILING;
  ctx.fillRect(0, 0, width, Math.max(0, py(ROOF)));
  for (let i = from; i <= to; i++) {
    const x = i * BAY + 0.9;
    const on = dice(i, 1, 3) === 0;
    ctx.fillStyle = BOARD;
    box(x + 0.25, 3.72, 0.03, ROOF - 3.72);
    box(x + 1.52, 3.72, 0.03, ROOF - 3.72);
    box(x, 3.64, 1.8, 0.1);
    ctx.fillStyle = on ? "#dfeaff" : "#5c7bb0";
    box(x + 0.06, 3.59, 1.68, 0.06);
    if (!on) continue;
    ctx.fillStyle = "rgba(214, 226, 255, 0.11)";
    ctx.beginPath();
    ctx.moveTo(at(x), py(3.59));
    ctx.lineTo(at(x + 1.8), py(3.59));
    ctx.lineTo(at(x + 3), py(-1));
    ctx.lineTo(at(x - 1.2), py(-1));
    ctx.fill();
  }
}

/** One piece of the back wall: a window to the street, or shelves with what this department sells. */
function drawBay(ctx: CanvasRenderingContext2D, box: Box, i: number, kind: Bay, at: (x: number) => number, py: (y: number) => number, scale: number): void {
  const x = i * BAY;
  if (kind === "window" || kind === "shutter") {
    ctx.fillStyle = "#3f5c90";
    box(x + 0.2, 0.75, 3.2, 2.6);
    ctx.fillStyle = "#93aaea";
    box(x + 0.3, 0.85, 3, 2.4);
    ctx.fillStyle = "#7a92d6"; // the houses across the street
    for (let k = 0; k < 4; k++) box(x + 0.3 + k * 0.75, 0.85, 0.75, 0.7 + dice(i * 4 + k, 2, 6) * 0.16);
    ctx.fillStyle = LAMP;
    if (dice(i, 3, 2)) box(x + 0.6 + dice(i, 4, 3) * 0.75, 1.1, 0.16, 0.2);
    ctx.fillStyle = "#3f5c90";
    box(x + 1.77, 0.85, 0.07, 2.4);
    box(x + 0.3, 2.65, 3, 0.06);
    if (kind === "shutter") { // half down, because the shop is closed
      ctx.fillStyle = "#5876ae";
      box(x + 0.3, 1.9 + dice(i, 6, 3) * 0.2, 3, 1.4 - dice(i, 6, 3) * 0.2);
      ctx.fillStyle = BOARD;
      for (let y = 1.9 + dice(i, 6, 3) * 0.2; y < 3.25; y += 0.2) box(x + 0.3, y, 3, 0.04);
    }
    ctx.fillStyle = BACK;
    box(x + 0.1, 0.65, 3.4, 0.12);
    box(x + 0.1, 0, 3.4, 0.4);
    return;
  }
  // A case that ends just before the next one.
  ctx.fillStyle = BACK;
  box(x + 0.06, 0, BAY - 0.12, 3.1);
  ctx.fillStyle = BOARD;
  box(x, 0, 0.09, 3.1);
  box(x + BAY - 0.09, 0, 0.09, 3.1);
  box(x, 3.05, BAY, 0.12);
  const goods = (k: number, row: number) => { ctx.fillStyle = GOODS[dice(i * 40 + k, 5 + row, 4)]!; };
  if (kind === "cold") {
    for (let door = 0; door < 3; door++) {
      ctx.fillStyle = COLD;
      box(x + 0.16 + door * 1.12, 0.3, 1.04, 2.6);
      ctx.fillStyle = "#7598ca";
      for (let row = 0; row < 4; row++) {
        box(x + 0.16 + door * 1.12, 0.3 + row * 0.65, 1.04, 0.05);
        for (let k = 0; k < 4; k++) if (dice(i * 12 + door * 4 + k, 10 + row, 5)) box(x + 0.26 + door * 1.12 + k * 0.23, 0.35 + row * 0.65, 0.16, 0.26 + dice(k + door, 14 + row, 3) * 0.08);
      }
      ctx.fillStyle = BOARD;
      box(x + 0.22 + door * 1.12, 1.35, 0.05, 0.55);
    }
    return;
  }
  const [rows, rise] = kind === "cartons" ? [3, 1] : kind === "fruit" || kind === "news" ? [4, 0.75] : [5, 0.6];
  for (let row = 0; row < rows; row++) {
    const y = 0.12 + row * rise;
    ctx.fillStyle = BOARD;
    box(x + 0.09, y - 0.06, BAY - 0.18, 0.07);
    if (kind === "tins") {
      for (let k = 0; k < 13; k++) { if (!dice(i * 13 + k, 20 + row, 7)) continue; goods(k >> 2, row); box(x + 0.17 + k * 0.255, y, 0.2, row % 2 ? 0.26 : 0.38); }
    } else if (kind === "bottles") {
      for (let k = 0; k < 15; k++) { if (!dice(i * 15 + k, 25 + row, 8)) continue; goods(k >> 2, row); box(x + 0.16 + k * 0.223, y, 0.15, 0.27); box(x + 0.205 + k * 0.223, y + 0.27, 0.06, 0.14); }
    } else if (kind === "cartons") {
      for (let k = 0; k < 4; k++) {
        const tall = 0.45 + dice(i * 4 + k, 30 + row, 4) * 0.12;
        goods(k, row);
        box(x + 0.16 + k * 0.83, y, 0.76, tall);
        ctx.fillStyle = BACK;
        box(x + 0.48 + k * 0.83, y + tall - 0.2, 0.12, 0.2);
      }
    } else if (kind === "loaves") {
      for (let k = 0; k < 6; k++) { if (!dice(i * 6 + k, 35 + row, 6)) continue; goods(k, row); box(x + 0.18 + k * 0.56, y, 0.46, 0.15); box(x + 0.24 + k * 0.56, y + 0.15, 0.34, 0.07); }
    } else if (kind === "news") {
      for (let k = 0; k < 6; k++) {
        goods(k, row);
        box(x + 0.2 + k * 0.55, y, 0.44, 0.6);
        ctx.fillStyle = BACK;
        box(x + 0.26 + k * 0.55, y + 0.43, 0.32, 0.09);
        if (dice(i * 6 + k, 45 + row, 2)) box(x + 0.26 + k * 0.55, y + 0.08, 0.32, 0.27);
      }
    } else { // trays of fruit
      for (let tray = 0; tray < 3; tray++) {
        goods(tray, row);
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const [fx, fy] = [at(x + 0.32 + tray * 1.1 + (k % 4) * 0.23 + (k > 3 ? 0.115 : 0)), py(y + (k > 3 ? 0.42 : 0.24))];
          ctx.moveTo(fx + 0.11 * scale, fy);
          ctx.arc(fx, fy, 0.11 * scale, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.fillStyle = BOARD;
        box(x + 0.15 + tray * 1.1, y, 1.04, 0.17);
      }
    }
  }
}

/** Stands where two cases meet, with a clock or an advertisement for milk on it. */
function drawPillar(ctx: CanvasRenderingContext2D, box: Box, i: number, at: (x: number) => number, py: (y: number) => number, scale: number): void {
  const x = i * BAY - 0.5;
  ctx.fillStyle = PILLAR;
  box(x, 0, 1, ROOF);
  ctx.fillStyle = BOARD;
  box(x, 0, 0.05, ROOF);
  box(x + 0.95, 0, 0.05, ROOF);
  box(x, 0, 1, 0.16);
  if (i % 6 === 0) { // ten past three
    for (const [colour, radius] of [[DECOR, 0.33], ["#a9bbf2", 0.26]] as const) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(at(x + 0.5), py(2.5), radius * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = DECOR;
    ctx.lineWidth = 0.05 * scale;
    ctx.beginPath();
    ctx.moveTo(at(x + 0.67), py(2.47));
    ctx.lineTo(at(x + 0.5), py(2.5));
    ctx.lineTo(at(x + 0.68), py(2.61));
    ctx.stroke();
    return;
  }
  ctx.fillStyle = "#3d5390";
  box(x + 0.15, 1.6, 0.7, 1);
  ctx.fillStyle = "#8fa3e0";
  box(x + 0.36, 1.72, 0.28, 0.5);
  box(x + 0.42, 2.22, 0.16, 0.1);
  box(x + 0.44, 2.32, 0.12, 0.13);
}

/** Where a sign hangs: every few metres, but not where an obstacle, the shelves or the way out is. */
function signs(solids: readonly Solid[], length: number): number[] {
  const found: number[] = [];
  for (let x = -8; x < length + 40; x += 1.7) {
    if (x > length - 8.5 && x < length + 7.5) continue;
    if (x - (found.at(-1) ?? -Infinity) < 10) continue;
    if (!solids.some((o) => o.x < x + 2.4 && o.x + o.w > x - 1)) found.push(x);
  }
  return found;
}

/** Hangs from the ceiling and shows what is sold here. */
function drawSign(ctx: CanvasRenderingContext2D, x: number, view: View): void {
  const { box, disc, line, shape } = pen(ctx, { x, y: 0, w: 0, h: 0 }, view);
  ctx.fillStyle = DECOR;
  box(0.2, 3.1, 0.03, 7);
  box(1.27, 3.1, 0.03, 7);
  box(0, 2.5, 1.5, 0.62);
  ctx.fillStyle = ctx.strokeStyle = "#8fa3e0";
  if (x < 62) { // apples
    for (const dx of [0.5, 0.75, 1]) { disc(dx, 2.77, 0.13); box(dx, 2.88, 0.03, 0.12); }
  } else if (x < 138) { // tins of fish, the cat's favourite
    ctx.beginPath();
    ctx.ellipse(view.px(x + 0.66), view.py(2.81), 0.3 * view.scale, 0.15 * view.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    shape(0.9, 2.81, 1.14, 2.97, 1.14, 2.65);
  } else if (x < 190) { // frozen
    ctx.lineWidth = 0.05 * view.scale;
    for (const [dx, dy] of [[0.22, 0], [0.11, 0.19], [-0.11, 0.19]] as const) line(0.75 - dx, 2.81 - dy, 0.75 + dx, 2.81 + dy);
  } else if (x < 262) { // cartons
    box(0.42, 2.6, 0.3, 0.24);
    box(0.78, 2.6, 0.3, 0.24);
    box(0.6, 2.87, 0.3, 0.18);
  } else if (x < 318) { // bottles
    for (const dx of [0.45, 0.69, 0.93]) { box(dx, 2.58, 0.13, 0.28); box(dx + 0.04, 2.86, 0.05, 0.16); }
  } else if (x < 350) { // bread
    for (const dx of [0.3, 0.62, 0.94]) shape(dx, 2.62, dx + 0.1, 2.62, dx + 0.28, 3, dx + 0.18, 3);
  } else { // the way to the tills
    box(0.35, 2.76, 0.5, 0.1);
    shape(0.8, 2.6, 0.8, 3.02, 1.15, 2.81);
  }
}

function drawShopFloor(ctx: CanvasRenderingContext2D, view: View, hanging: readonly number[]): void {
  for (const x of hanging) if (x > view.left - 2 && x < view.right + 1) drawSign(ctx, x, view);
  const { px, py, left, right, scale, width, pixels } = view;
  if (py(0) >= pixels) return;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = "#1a2142"; // big tiles, and the lamps mirrored in them
  ctx.fillRect(0, py(-0.45), width, 0.03 * scale);
  for (let i = Math.floor(left / 1.2); i * 1.2 < right; i++) {
    ctx.fillRect(px(i * 1.2), py(0), 0.03 * scale, 0.45 * scale);
    ctx.fillRect(px(i * 1.2 + 0.6), py(-0.45), 0.03 * scale, 0.55 * scale);
    if (dice(i, 40, 4) === 0) ctx.fillRect(px(i * 1.2 + 0.2), py(-0.2), 0.75 * scale, 0.05 * scale);
  }
  ctx.fillStyle = EDGE;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

/** The door to the street, wide open, below a street lamp. */
function drawDoor(ctx: CanvasRenderingContext2D, view: View, x: number, floor: number): void {
  if (x - 5 > view.right) return;
  const { py } = view;
  const { box, disc, shape } = pen(ctx, { x: x - 1.5, y: floor, w: 0, h: 0 }, view);
  const [wide, tall] = [3.6, 2.3];
  // The front wall of the shop, to beyond the screen.
  ctx.fillStyle = PILLAR;
  box(-1.4, 0, 60, 11);
  ctx.fillStyle = BOARD;
  box(-1.4, 0, 0.08, 11);
  box(-1.4, 0, 60, 0.16);
  ctx.fillStyle = DECOR;
  box(-0.12, 0, wide + 0.24, tall + 0.12);
  const light = ctx.createLinearGradient(0, py(floor + tall), 0, py(floor));
  light.addColorStop(0, "#8fa6ea");
  light.addColorStop(1, "#e6edff");
  ctx.fillStyle = light;
  box(0, 0, wide, tall);
  ctx.fillStyle = "#8ea1e0"; // the houses across the street
  for (let k = 0; k < 6; k++) box(k * 0.6, 0, k < 5 ? 0.63 : 0.6, 0.45 + dice(k, 50, 5) / 9);
  ctx.fillStyle = "#cfdafb"; // the pavement
  box(0, 0, wide, 0.12);
  // The lamp and its light.
  ctx.fillStyle = "rgba(255, 238, 190, 0.55)";
  shape(2.62, 1.86, 2.92, 1.86, 3.5, 0.03, 2.04, 0.03);
  ctx.fillStyle = DECOR;
  box(3.18, 0.06, 0.07, 1.95);
  box(2.75, 1.96, 0.5, 0.06);
  ctx.fillStyle = "#fff3cf";
  disc(2.77, 1.9, 0.13);
  // Both wings, opened to the sides, and a striped awning above.
  for (const door of [-0.95, wide + 0.18]) {
    ctx.fillStyle = DECOR;
    box(door, 0, 0.77, tall);
    ctx.fillStyle = "#7f97dc";
    box(door + 0.1, 0.45, 0.57, tall - 0.6);
  }
  for (let k = 0; k < 9; k++) {
    ctx.fillStyle = k % 2 ? "#8fa3e0" : DECOR;
    box(-0.45 + k * 0.5, tall + 0.2, 0.5, 0.42);
  }
}

function drawBehind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, disc } = pen(ctx, o, view);
  ctx.fillStyle = ctx.strokeStyle = DECOR;
  ctx.lineWidth = 0.05 * view.scale;
  switch ((o as ShopThing).look) {
    case "crate": for (let x = 0.11; x < w - 0.05; x += 0.15) disc(x, h + 0.04, 0.08); break;
    case "basket": // its handle
      line(0.12, h, 0.2, h + 0.22);
      line(w - 0.12, h, w - 0.2, h + 0.22);
      box(0.18, h + 0.2, w - 0.36, 0.05);
      break;
    case "stall": // fruit, low and pale, because the cat runs over it
      ctx.fillStyle = "#6a7fc2";
      for (let heap = 0; heap < 5; heap++) for (let k = 0; k < 4; k++) disc(0.2 + heap * 0.79 + k * 0.17, h + 0.02, 0.09);
      break;
    case "sixpack": for (let i = 0; i < 4; i++) box(0.06 + i * 0.14, h, 0.06, 0.13); break;
    case "flowers":
      for (let i = 0; i < 5; i++) {
        const x = w * (0.18 + i * 0.16);
        const tall = 0.24 + (i % 2) * 0.14;
        line(x, h, x + (i - 2) * 0.05, h + tall);
        disc(x + (i - 2) * 0.05, h + tall, 0.075);
      }
      break;
    case "till": { // its number, hung well above the cat
      const y = h + 1.65;
      for (const x of [w / 2 - 0.25, w / 2 + 0.22]) box(x, y + 0.6, 0.03, 7);
      box(w / 2 - 0.4, y, 0.8, 0.62);
      ctx.fillStyle = "#8fa3e0";
      if (o.x < 365) { box(w / 2 - 0.02, y + 0.1, 0.09, 0.42); box(w / 2 - 0.1, y + 0.43, 0.09, 0.09); }
      else {
        for (const up of [0.1, 0.27, 0.44]) box(w / 2 - 0.13, y + up, 0.27, 0.08);
        box(w / 2 + 0.05, y + 0.27, 0.09, 0.25);
        box(w / 2 - 0.13, y + 0.1, 0.09, 0.25);
      }
      break;
    }
    case "cart": for (const x of [0.25, w - 0.25]) disc(x, -0.1, 0.1); break;
    case "pallets": for (const x of [0.15, w / 2 - 0.1, w - 0.35]) box(x, -0.2, 0.2, 0.22); break;
    case "bread": case "papers": case "sweets": // on wheels
      for (const x of [0.16, w - 0.16]) { box(x - 0.03, -0.12, 0.06, 0.14); disc(x, -0.13, 0.07); }
      break;
    case "jars": case "tins": case "cereal": case "wine": case "water":
      for (const x of [0.08, w - 0.18]) box(x, -0.2, 0.1, 0.22);
      break;
    case "banner": box(-0.1, h - 0.02, w + 0.2, 0.06); break;
    case "shelf": { // a girder on two posts, with price tags. Below it the way is open, also over what stands there.
      for (const x of [0.12, w - 0.2]) box(x, -o.y, 0.08, o.y);
      box(0.12, -0.36, w - 0.24, 0.05);
      ctx.lineWidth = 0.035 * view.scale;
      const n = Math.round((w - 0.3) / 0.6);
      for (let k = 0; k < n; k++) line(0.15 + (k * (w - 0.3)) / n, k % 2 ? 0 : -0.33, 0.15 + ((k + 1) * (w - 0.3)) / n, k % 2 ? -0.33 : 0);
      ctx.fillStyle = "#8fa3e0";
      for (let x = 0.9; x < w - 0.6; x += 1.5) box(x, -0.42, 0.26, 0.16);
      break;
    }
  }
}

function drawThing(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, round, disc, shape } = pen(ctx, o, view);
  const paint = (colour: string) => { ctx.fillStyle = colour; };
  /** Boards one above the other, with goods from left to right on each. */
  const shelves = (rows: number, every: number, item: (x: number, y: number, i: number, row: number) => void) => {
    const rise = (h - 0.1) / rows;
    for (let row = 0; row < rows; row++) {
      const y = 0.05 + row * rise;
      paint(DIM);
      box(0.04, y, w - 0.08, 0.05);
      const count = Math.floor((w - 0.14) / every);
      const start = (w - count * every) / 2;
      for (let i = 0; i < count; i++) { paint(DETAIL); item(start + i * every, y + 0.05, i, row); }
    }
  };
  fillSolid(ctx, o, view);
  switch ((o as ShopThing).look) {
    case "crate": for (let y = 0.05; y + 0.08 < h; y += 0.12) box(0.05, y, w - 0.1, 0.07); paint(SOLID); box(w / 2 - 0.04, 0, 0.08, h); break;
    case "basket":
      for (let x = 0.1; x < w - 0.05; x += 0.1) line(x, 0.05, x, h - 0.12);
      for (const y of [0.05, 0.16, 0.27]) line(0.05, y, w - 0.05, y);
      box(0, h - 0.11, w, 0.06);
      break;
    case "stall":
      box(0, h - 0.16, w, 0.05);
      for (let x = 0.12; x + 0.2 < w; x += 0.3) box(x, 0.05, 0.18, h - 0.27);
      paint("#8fa3e0"); // price tags
      for (let k = 0; k < 5; k++) box(0.34 + k * 0.79, h - 0.21, 0.2, 0.14);
      break;
    case "cans":
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) {
        const [cw, ch] = [(w - 0.06) / 3, (h - 0.05) / 3];
        paint(DETAIL);
        box(0.04 + i * cw, 0.02 + row * ch, cw - 0.03, ch - 0.03);
        paint(PALE);
        box(0.04 + i * cw, 0.05 + row * ch, cw - 0.03, 0.05);
      }
      break;
    case "sixpack": for (let i = 1; i < 4; i++) line((w * i) / 4, 0, (w * i) / 4, h); box(0, h * 0.42, w, 0.1); paint(SOLID); box(w / 2 - 0.09, h * 0.46, 0.18, 0.045); break;
    case "flowers": box(0, h - 0.1, w, 0.05); for (let x = 0.12; x < w - 0.05; x += 0.12) line(x, 0.04, x, h - 0.12); break;
    case "bread": shelves(5, 0.44, (x, y, i, row) => { if (dice(i + Math.round(o.x), 70 + row, 5)) { round(x + 0.03, y, 0.38, 0.17, 0.08); paint(SOLID); for (const k of [0.12, 0.21, 0.3]) box(x + k, y + 0.08, 0.025, 0.07); } }); break;
    case "jars": shelves(4, 0.24, (x, y, i, row) => { round(x + 0.03, y, 0.18, 0.24, 0.04); paint(PALE); box(x + 0.05, y + 0.25, 0.14, 0.04); if ((i + row) % 3) box(x + 0.06, y + 0.07, 0.12, 0.08); }); break;
    case "tins":
      shelves(4, 0.2, (x, y, i, row) => {
        for (const up of dice(i, 75 + row, 4) ? [0, 0.16] : [0]) { paint(DETAIL); box(x + 0.02, y + up, 0.16, 0.145); paint((i >> 1) % 2 ? PALE : DIM); box(x + 0.02, y + up + 0.045, 0.16, 0.055); }
      });
      break;
    case "cereal": shelves(4, 0.26, (x, y, i, row) => { const tall = 0.24 + dice(i >> 1, 80 + row, 3) * 0.035; box(x + 0.02, y, 0.22, tall); paint((i >> 1) % 2 ? PALE : SOLID); disc(x + 0.13, y + tall * 0.58, 0.05); }); break;
    case "papers": shelves(3, 0.36, (x, y, i, row) => { box(x + 0.03, y, 0.3, 0.42); paint(dice(i, 85 + row, 2) ? PALE : SOLID); box(x + 0.07, y + 0.31, 0.22, 0.06); paint(SOLID); box(x + 0.07, y + 0.07, 0.22, 0.17); }); break;
    case "wine": shelves(5, 0.3, (x, y, i, row) => { disc(x + 0.15, y + 0.13, 0.115); paint(SOLID); disc(x + 0.15, y + 0.13, 0.08); if (dice(i, 90 + row, 4)) { paint(PALE); disc(x + 0.15, y + 0.13, 0.045); } }); break;
    case "water": shelves(3, 0.5, (x, y) => { round(x + 0.05, y, 0.4, 0.38, 0.07); box(x + 0.19, y + 0.36, 0.12, 0.09); paint(SOLID); for (const up of [0.1, 0.2, 0.3]) box(x + 0.05, y + up, 0.4, 0.025); }); break;
    case "sweets": shelves(4, 0.32, (x, y, i, row) => { round(x + 0.03, y, 0.26, 0.29, 0.1); box(x + 0.08, y + 0.27, 0.16, 0.05); paint((i + row) % 2 ? PALE : "#3a4678"); for (const [a, b] of [[0.1, 0.07], [0.19, 0.09], [0.13, 0.17], [0.21, 0.19]] as const) disc(x + a, y + b, 0.032); }); break;
    case "cart": { // cartons
      const rows = 2;
      const tall = (h - 0.1) / rows;
      for (let row = 0; row < rows; row++) for (let i = 0; i < 3 - row; i++) {
        const cw = (w - 0.1) / (3 - row);
        paint(DETAIL);
        box(0.06 + i * cw, 0.07 + row * tall, cw - 0.04, tall - 0.04);
        paint(SOLID);
        box(0.06 + i * cw + cw / 2 - 0.06, 0.07 + row * tall + tall - 0.26, 0.09, 0.22);
      }
      break;
    }
    case "pallets": // cartons on wood, wrapped in film
      box(0, 0.02, w, 0.06);
      box(0, 0.14, w, 0.05);
      for (let i = 0; i * 0.6 + 0.6 < w; i++) for (let row = 0; row < 3; row++) {
        paint((i + row) % 4 ? DIM : DETAIL);
        box(0.13 + i * 0.6, 0.24 + row * 0.49, 0.55, 0.44);
        paint(SOLID);
        box(0.36 + i * 0.6, 0.5 + row * 0.49, 0.09, 0.18);
      }
      ctx.strokeStyle = PALE;
      for (let x = 0.2; x + 1.6 < w; x += 1.5) line(x, 0.25, x + 1.4, h - 0.08);
      break;
    case "freezer": { // a long chest with glass lids
      box(0, h - 0.13, w, 0.06);
      for (let x = 0.08; x + 1.1 < w; x += 1.22) {
        paint("#38477f");
        box(x, h - 0.36, 1.14, 0.19);
        paint("#6d82c8");
        shape(x + 0.12, h - 0.36, x + 0.24, h - 0.36, x + 0.42, h - 0.17, x + 0.3, h - 0.17);
      }
      paint(DETAIL);
      for (let y = 0.06; y < 0.2; y += 0.06) box(w - 1.1, y, 0.9, 0.025);
      ctx.strokeStyle = PALE; // a snowflake
      for (const [dx, dy] of [[0.13, 0], [0.065, 0.113], [-0.065, 0.113]] as const) line(w / 2 - dx, 0.26 - dy, w / 2 + dx, 0.26 + dy);
      break;
    }
    case "deli": // cheese behind glass
      paint(DIM);
      box(0.06, 0.42, w - 0.12, h - 0.5);
      paint(DETAIL);
      box(0, 0.36, w, 0.06);
      for (let x = 0.12; x + 0.1 < w; x += 0.24) box(x, 0.05, 0.14, 0.26);
      paint(PALE);
      for (let k = 0; k < 4; k++) {
        const x = 0.18 + k * 0.7;
        if (k % 2) round(x, 0.42, 0.5, 0.24, 0.05);
        else shape(x, 0.42, x + 0.55, 0.42, x + 0.55, 0.72);
      }
      paint(DIM);
      for (const [a, b] of [[0.55, 0.5], [0.64, 0.58], [1.95, 0.5], [2.04, 0.58]] as const) disc(a, b, 0.035);
      break;
    case "till": // the belt
      paint(PALE);
      box(0.1, h - 0.12, w * 0.62, 0.06);
      paint(DETAIL);
      box(0, h - 0.19, w, 0.05);
      for (let x = 0.1; x + 0.8 < w; x += 0.95) box(x, 0.08, 0.85, h - 0.34);
      break;
    case "fridge": { // milk behind glass doors
      const doors = Math.round(w / 1.1);
      const wide = (w - 0.06) / doors;
      box(0, h - 0.22, w, 0.05);
      for (let d = 0; d < doors; d++) {
        const x = 0.05 + d * wide;
        paint("#26315c");
        box(x, 0.16, wide - 0.05, h - 0.42);
        for (let row = 0; row < 3; row++) {
          paint(SOLID);
          box(x, 0.16 + row * 0.49, wide - 0.05, 0.04);
          paint("#5b6cae");
          for (let k = 0; k * 0.2 + 0.3 < wide; k++) if (dice(k + d * 5, 100 + row, 6)) { box(x + 0.1 + k * 0.2, 0.2 + row * 0.49, 0.13, 0.22); box(x + 0.13 + k * 0.2, 0.42 + row * 0.49, 0.07, 0.07); }
        }
        paint(EDGE);
        box(x + wide - 0.13, 0.75, 0.035, 0.42);
      }
      break;
    }
    case "oven": // two ovens for bread, one still warm
      box(0, h - 0.2, w, 0.05);
      for (let k = 0; k < 2; k++) {
        const x = 0.12 + (k * (w - 0.14)) / 2;
        const wide = (w - 0.14) / 2 - 0.1;
        for (const y of [0.15, 0.92]) {
          paint(DETAIL);
          box(x, y, wide, 0.66);
          paint(k === 0 && y > 0.5 ? "#b99a63" : SOLID);
          box(x + 0.12, y + 0.1, wide - 0.24, 0.32);
          paint(PALE);
          box(x + 0.2, y + 0.52, wide - 0.4, 0.05);
        }
      }
      break;
    case "banner": // special offer
      paint(FOLD);
      box(0, h - 0.14, w, 0.05);
      box(0, 0.1, w, 0.05);
      for (const x of [0.06, w - 0.1]) box(x, 0.15, 0.04, h - 0.29);
      ctx.strokeStyle = FOLD;
      ctx.lineWidth = 0.07 * view.scale;
      line(w / 2 - 0.17, 0.62, w / 2 + 0.17, 1.2);
      disc(w / 2 - 0.13, 1.1, 0.1);
      disc(w / 2 + 0.13, 0.72, 0.1);
      break;
  }
  lightSolid(ctx, o, view);
}

/** Between the shelves of a small shop. */
export function inTheShop({ solids, length }: Pick<Level, "solids" | "length">): Scenery {
  const hanging = signs(solids, length);
  return {
    background: drawBackWall,
    goal: drawDoor,
    floor: (ctx, view) => drawShopFloor(ctx, view, hanging),
    behind: drawBehind,
    solid: drawThing,
  };
}
