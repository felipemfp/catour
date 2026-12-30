import type { Solid } from "../game/types";
import type { StreetLook, StreetThing } from "../levels/street";
import { DECOR, DETAIL, dice, EDGE, farWall, fillSolid, FLOOR, LAMP, lightSolid, pen, SOLID, type Box, type FarWall, type Scenery, type View } from "./scenery";
import { nightSky } from "./sky";

/** The wall along the pavement. Taller than everything that stands on the street: the cat escapes onto it. */
export const WALL_TOP = 2.1;

const [FAR, HOUSES] = ["#8ea1e0", ["#7a8fd2", "#6f85cb", "#8297d8"]];
/** Windows without light, and the lines on the houses. */
const [PANE, TRIM] = ["#6176bd", "#93a6e4"];
/** The wall, what is set into it, and the stones along its top. */
const [WALL, DEEP, COPING] = ["#5668ad", "#4a5b9d", "#8d9fe0"];
/** Lines on dark things that need more than one shade. */
const [DIM, PALE] = ["#1d2549", "#46538c"];

const sky = nightSky("#4259b0", "#b0c2f7", 0.7);

function drawSky(ctx: CanvasRenderingContext2D, view: View): void {
  const { width, pixels } = view;
  sky(ctx, view);
  const { box, from, to, scale } = farWall(ctx, view, 0.03);
  ctx.fillStyle = "#fbfcff";
  for (let i = Math.floor(from / 0.7); i * 0.7 < to; i++) {
    const size = 0.018 + dice(i, 2, 3) * 0.008;
    box(i * 0.7, 2.9 + dice(i, 1, 21) / 10, size, size);
  }
  // So far away that it stays put: a thin moon, high above the way ahead.
  const [x, y, r] = [width * 0.62, pixels * 0.13, 0.42 * scale];
  ctx.fillStyle = "#6a80cf"; // its dark side, or stars would shine through it
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fbfcff";
  ctx.beginPath();
  // Two circles as large as each other, half a radius apart, meet at these angles.
  const [outer, inner, lean] = [Math.acos(-0.25), Math.acos(0.25), 0.35];
  ctx.arc(x, y, r, lean - outer, lean + outer);
  ctx.arc(x - (r / 2) * Math.cos(lean), y - (r / 2) * Math.sin(lean), r, lean + inner, lean - inner, true);
  ctx.fill();
}

/** Roofs on the horizon, and now and then a church whose clock says ten past three. */
function drawHorizon(ctx: CanvasRenderingContext2D, view: View): void {
  const { box, at, py, scale, from, to } = farWall(ctx, view, 0.12);
  const add = cornersOn(ctx, at, py);
  ctx.fillStyle = FAR;
  ctx.beginPath();
  for (let i = Math.floor(from / 0.9) - 1; i * 0.9 < to; i++) {
    const x = i * 0.9;
    const top = 2.7 + dice(i, 3, 8) / 10;
    box(x, 2, 0.92, top - 2);
    if (dice(i, 4, 2)) add(x - 0.05, top, x + 0.46, top + 0.35, x + 0.97, top);
  }
  const churches: number[] = [];
  for (let x = Math.floor((from - 5.7) / 9) * 9 + 14; x < to + 0.1; x += 9) churches.push(x);
  for (const x of churches) {
    box(x, 2, 0.62, 2.1);
    add(x - 0.06, 4.08, x + 0.31, 5, x + 0.68, 4.08);
  }
  ctx.fill();
  for (const x of churches) {
    ctx.fillStyle = "#dfe7ff";
    ctx.beginPath();
    ctx.arc(at(x + 0.31), py(3.75), 0.17 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PANE;
    ctx.lineWidth = Math.max(1, 0.025 * scale);
    ctx.beginPath();
    ctx.moveTo(at(x + 0.42), py(3.73));
    ctx.lineTo(at(x + 0.31), py(3.75));
    ctx.lineTo(at(x + 0.42), py(3.82));
    ctx.stroke();
  }
}

/** Adds a shape to the path. Corners as x, y, x, y, ... */
const cornersOn = (ctx: CanvasRenderingContext2D, at: FarWall["at"], py: FarWall["py"]) => (...corners: number[]) => {
  ctx.moveTo(at(corners[0]!), py(corners[1]!));
  for (let k = 2; k < corners.length; k += 2) ctx.lineTo(at(corners[k]!), py(corners[k + 1]!));
};
const shapeOn = (ctx: CanvasRenderingContext2D, at: FarWall["at"], py: FarWall["py"]) => (...corners: number[]) => {
  ctx.beginPath();
  cornersOn(ctx, at, py)(...corners);
  ctx.fill();
};

const HOUSE = 3.4;
/** What is across the wall, by first letter: gable, stepped gable, mansard, flat, or trees under an open sky. */
const FRONTS = "gmtsfgts";

/** A row of old houses. Only what is above the wall is drawn. */
function drawHouses(ctx: CanvasRenderingContext2D, view: View): void {
  const far = farWall(ctx, view, 0.5);
  for (let i = Math.floor((far.from - 0.15) / HOUSE); i * HOUSE < far.to + 0.15; i++) drawHouse(far, i);
}

function drawHouse({ ctx, box, at, py, scale }: FarWall, i: number): void {
  const x = i * HOUSE;
  const shape = shapeOn(ctx, at, py);
  const kind = FRONTS.charAt(i & 7);
  const colour = HOUSES[((i % 3) + 3) % 3]!;
  if (kind === "t") return drawTrees(ctx, at, py, scale, i);
  const top = 3.2 + dice(i, 10, 4) * 0.1;
  ctx.fillStyle = colour;
  box(x, 1, HOUSE, top - 1);
  if (kind === "g") {
    box(x + 2.5, top, 0.32, 1.02);
    shape(x - 0.1, top, x + HOUSE / 2, top + 1.1, x + HOUSE + 0.1, top);
  } else if (kind === "s") {
    for (let k = 1; k < 5; k++) box(x + k * 0.33, top + (k - 1) * 0.25, HOUSE - k * 0.66, 0.26);
  } else if (kind === "m") {
    box(x + 0.5, top, 0.3, 1.2);
    shape(x - 0.08, top, x + 0.3, top + 0.85, x + HOUSE - 0.3, top + 0.85, x + HOUSE + 0.08, top);
  } else {
    box(x - 0.06, top, HOUSE + 0.12, 0.16);
    box(x + 2.2, top, 0.05, 0.95); // an aerial
    box(x + 1.95, top + 0.8, 0.55, 0.04);
    box(x + 2.02, top + 0.62, 0.41, 0.04);
  }
  ctx.fillStyle = TRIM;
  if (kind !== "s") box(x, top - 0.06, HOUSE, 0.06);
  // One lit window at most in each house: it is three in the morning.
  const awake = dice(i, 11, 5);
  for (let k = 0; k < 3; k++) {
    const left = x + 0.42 + k * 0.98;
    ctx.fillStyle = TRIM;
    box(left - 0.05, 2.2, 0.68, 0.07);
    ctx.fillStyle = k === awake ? LAMP : PANE;
    box(left, 2.27, 0.58, 0.72);
    ctx.fillStyle = colour;
    if (k === awake) somebody(ctx, box, at, py, scale, left, dice(i, 12, 3));
    ctx.fillStyle = colour;
    box(left + 0.27, 2.27, 0.04, 0.72);
    box(left, 2.7, 0.58, 0.04);
  }
  if (kind !== "f") { // and one below the roof
    const y = top + (kind === "m" ? 0.2 : 0.25);
    ctx.fillStyle = awake === 3 ? LAMP : PANE;
    box(x + HOUSE / 2 - 0.2, y, 0.4, 0.42);
    ctx.fillStyle = colour;
    box(x + HOUSE / 2 - 0.02, y, 0.04, 0.42);
  }
}

/** Two trees in a garden. */
function drawTrees(ctx: CanvasRenderingContext2D, at: FarWall["at"], py: FarWall["py"], scale: number, i: number): void {
  ctx.fillStyle = "#6880c4";
  ctx.beginPath();
  for (const [dx, y, r] of [[0.75, 2.45, 0.62], [1.2, 2.85, 0.5], [0.5, 2.9, 0.38], [2.45, 2.2, 0.55], [2.85, 2.45, 0.42]] as const) {
    const [x, up] = [at(i * HOUSE + dx), py(y + dice(i, 13, 3) * 0.08)];
    ctx.moveTo(x + r * scale, up);
    ctx.arc(x, up, r * scale, 0, Math.PI * 2);
  }
  ctx.fill();
}

/** Who is still awake: a reader, a plant, or a cat that watches the street. */
function somebody(ctx: CanvasRenderingContext2D, box: Box, at: FarWall["at"], py: FarWall["py"], scale: number, x: number, who: number): void {
  ctx.fillStyle = "#8a7a5c";
  const round = (cx: number, y: number, rx: number, ry: number) => {
    ctx.moveTo(at(cx) + rx * scale, py(y));
    ctx.ellipse(at(cx), py(y), rx * scale, ry * scale, 0, 0, Math.PI * 2);
  };
  ctx.beginPath();
  if (who === 0) { round(x + 0.15, 2.6, 0.07, 0.085); round(x + 0.15, 2.4, 0.12, 0.13); }
  else if (who === 1) { box(x + 0.36, 2.27, 0.14, 0.12); round(x + 0.43, 2.47, 0.12, 0.13); }
  else {
    round(x + 0.42, 2.36, 0.07, 0.12);
    round(x + 0.42, 2.51, 0.055, 0.05);
    box(x + 0.37, 2.52, 0.03, 0.07);
    box(x + 0.44, 2.52, 0.03, 0.07);
  }
  ctx.fill();
}

const LAMP_EVERY = 12.5;
/** Street lamps behind the wall, or their light on it. */
function drawLamps({ ctx, box, at, py, scale, from, to }: FarWall, lights: boolean): void {
  for (let i = Math.floor(from / LAMP_EVERY) - 1; i * LAMP_EVERY < to + 2; i++) {
    const x = i * LAMP_EVERY + 6;
    if (lights) {
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = LAMP;
      shapeOn(ctx, at, py)(x + 0.1, WALL_TOP, x + 1.4, WALL_TOP, x + 2.1, 0, x - 0.6, 0);
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.fillStyle = LAMP;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(at(x + 0.75), py(3.84), 0.28 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#3f4e8c";
    box(x, WALL_TOP, 0.09, 1.95);
    box(x - 0.04, 2.7, 0.17, 0.06);
    box(x, 4.02, 0.85, 0.06);
    box(x + 0.5, 3.9, 0.5, 0.13);
    ctx.fillStyle = LAMP;
    box(x + 0.56, 3.83, 0.38, 0.07);
  }
}

const SECTION = 5.4;
/** The wall is another one every few metres, by first letter: bricks, shop, fence, garage, ivy, posters. */
const SECTIONS = "bsipfsbg";

/** Moves along with the street, because it stands right behind it. */
function drawWall(ctx: CanvasRenderingContext2D, view: View): void {
  const wall = farWall(ctx, view, 1);
  const { box, from, to } = wall;
  drawLamps(wall, false);
  ctx.fillStyle = WALL;
  ctx.fillRect(0, wall.py(WALL_TOP), view.width, wall.py(0) - wall.py(WALL_TOP) + 2); // down behind the edge of the pavement
  for (let i = Math.floor(from / SECTION); i * SECTION < to; i++) drawSection(wall, i);
  // One edge along everything, for the cat.
  ctx.fillStyle = DEEP;
  ctx.fillRect(0, wall.py(WALL_TOP - 0.1), view.width, 0.05 * view.scale);
  ctx.fillRect(0, wall.py(0.12), view.width, 0.12 * view.scale);
  ctx.fillStyle = COPING;
  ctx.fillRect(0, wall.py(WALL_TOP), view.width, wall.py(WALL_TOP - 0.1) - wall.py(WALL_TOP));
  ctx.fillStyle = DEEP;
  for (let i = Math.floor(from / 0.9); i * 0.9 < to; i++) box(i * 0.9, WALL_TOP - 0.1, 0.03, 0.07);
  drawLamps(wall, true);
}

function drawSection({ ctx, box, at, py, scale }: FarWall, i: number): void {
  const x = i * SECTION;
  const [shape, add] = [shapeOn(ctx, at, py), cornersOn(ctx, at, py)];
  /** In one go, because every fill costs about as much as a hundred rectangles. */
  const discs = (...all: [dx: number, y: number, radius: number][]) => {
    ctx.beginPath();
    for (const [dx, y, radius] of all) {
      ctx.moveTo(at(x + dx) + radius * scale, py(y));
      ctx.arc(at(x + dx), py(y), radius * scale, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  const paint = (colour: string) => { ctx.fillStyle = colour; };
  const kind = SECTIONS.charAt(i & 7);
  paint(DEEP);
  box(x, 0, 0.28, WALL_TOP); // a pillar between two of them
  switch (kind) {
    case "b": case "p": case "i":
      for (let k = 0; k < 16; k++) box(x + 0.45 + (k % 8) * 0.6 + dice(i * 16 + k, 20, 3) * 0.1, 0.25 + dice(i * 16 + k, 21, 13) * 0.13, 0.32, 0.1);
      if (kind === "p") poster(i);
      if (kind === "i") {
        paint("#46619c"); // ivy that hangs over the edge
        discs(...Array.from({ length: 44 }, (_, j) => [j % 11, Math.floor(j / 11)] as const).filter(([k, n]) => n <= dice(i * 11 + k, 22, 4))
          .map(([k, n]): [number, number, number] => [0.75 + k * 0.42 + (n % 2) * 0.1, 1.94 - n * 0.24, 0.2 - n * 0.02]));
      }
      if (kind === "b") { // a door into the garden
        paint("#42528f");
        box(x + 3.3, 0, 1.05, 1.62);
        shape(x + 3.3, 1.6, x + 3.45, 1.78, x + 3.82, 1.86, x + 4.2, 1.78, x + 4.35, 1.6);
        paint(DEEP);
        for (const dx of [0.3, 0.6]) box(x + 3.3 + dx, 0.1, 0.04, 1.6);
        paint(TRIM);
        discs([4.2, 0.85, 0.045]);
      }
      break;
    case "s": shop(dice(i, 23, 3), dice(i, 24, 3) === 0); break;
    case "f":
      for (let k = 0; k < 17; k++) box(x + 0.36 + k * 0.295, 0, 0.035, WALL_TOP);
      paint("#6275bb");
      for (const y of [0.45, 1.55]) box(x + 0.28, y, SECTION - 0.28, 0.1);
      paint(DEEP);
      discs([3.1, 1.12, 0.06]); // a knothole to look through
      break;
    default: // a garage
      paint("#4d5fa3");
      box(x + 1.1, 0, 3.2, 1.72);
      paint("#42528f");
      for (let k = 1; k < 6; k++) box(x + 1.1, k * 0.29, 3.2, 0.04);
      box(x + 2.5, 0.5, 0.4, 0.08);
      paint(TRIM);
      box(x + 4.6, 1.2, 0.3, 0.3);
      paint(DEEP);
      box(x + 4.64, 1.32, 0.22, 0.06);
  }

  /** Missing: one cat. And a concert, or what else there is to see. */
  function poster(seed: number): void {
    for (let k = 0; k < 3; k++) {
      const [left, y] = [x + 1 + k * 1.35, 0.72 + dice(seed * 3 + k, 25, 3) * 0.08];
      paint(k === 1 ? "#a9b8ea" : "#8396d6");
      box(left, y, 0.72, 0.95);
      paint(DEEP);
      if (k === 1) {
        discs([left - x + 0.36, y + 0.42, 0.15]);
        shape(left + 0.22, y + 0.48, left + 0.22, y + 0.68, left + 0.36, y + 0.55, left + 0.5, y + 0.68, left + 0.5, y + 0.48);
        box(left + 0.12, y + 0.76, 0.48, 0.09);
        box(left + 0.18, y + 0.1, 0.36, 0.06);
      } else if (k === 0) { discs([left - x + 0.28, y + 0.3, 0.1]); box(left + 0.34, y + 0.3, 0.04, 0.42); box(left + 0.34, y + 0.66, 0.2, 0.07); }
      else for (const [n, wide] of [0.5, 0.36, 0.5, 0.26].entries()) box(left + 0.11, y + 0.75 - n * 0.18, wide, 0.08);
    }
  }

  /** A low shop: its sign, a door, and a window with bread, fish or lamps in it. */
  function shop(sells: number, lit: boolean): void {
    paint("#42528f");
    box(x + 0.28, 0, SECTION - 0.28, WALL_TOP);
    paint("#6a7dc6");
    box(x + 0.28, 1.68, SECTION - 0.28, 0.3);
    const glass = lit ? "#dcc68f" : "#7388cf";
    paint(glass);
    box(x + 0.6, 0.45, 2.75, 1.1);
    box(x + 3.95, 0.45, 0.72, 1.1);
    paint(DEEP);
    box(x + 3.72, 0, 0.1, 1.6);
    box(x + 4.8, 0, 0.1, 1.6);
    box(x + 0.6, 0.72, 2.75, 0.04);
    paint(lit ? "#a48d5e" : "#566ab4");
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const left = 0.72 + k * 0.67;
      if (sells === 0) box(x + left, 0.76, 0.5, 0.17);
      else if (sells === 1) { box(x + left + 0.08, 0.76, 0.34, 0.3); box(x + left + 0.14, 1.06, 0.22, 0.07); }
      else { box(x + left + 0.23, 1.3, 0.03, 0.25); add(x + left + 0.05, 1.12, x + left + 0.17, 1.32, x + left + 0.33, 1.32, x + left + 0.45, 1.12); }
    }
    if (sells === 2) ctx.fill();
    if (sells === 0) discs(...[0.84, 1.08, 1.51, 1.75, 2.18, 2.42, 2.85, 3.09].map((dx): [number, number, number] => [dx, 0.9, 0.1]));
    paint("#c3cff6"); // what the sign shows
    ctx.beginPath();
    if (sells === 0) for (const dx of [2.35, 2.65, 2.95]) add(x + dx, 1.74, x + dx + 0.09, 1.74, x + dx + 0.24, 1.92, x + dx + 0.15, 1.92);
    else if (sells === 1) { ctx.ellipse(at(x + 2.7), py(1.83), 0.26 * scale, 0.09 * scale, 0, 0, Math.PI * 2); add(x + 2.92, 1.83, x + 3.12, 1.92, x + 3.12, 1.74); }
    ctx.fill();
    if (sells === 2) discs([2.4, 1.83, 0.08], [2.7, 1.83, 0.08], [3, 1.83, 0.08]);
  }
}

/** The pavement, its kerb, and the road in front of it. */
function drawPavement(ctx: CanvasRenderingContext2D, view: View): void {
  const { py, scale, width, pixels } = view;
  if (py(0) >= pixels) return;
  const { box, from, to } = farWall(ctx, view, 1);
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = "#1a2142";
  for (let i = Math.floor(from / 0.8); i * 0.8 < to; i++) box(i * 0.8, -0.3, 0.03, 0.3);
  ctx.fillStyle = DETAIL; // the kerb
  ctx.fillRect(0, py(-0.3), width, 0.09 * scale);
  ctx.fillStyle = FLOOR;
  for (let i = Math.floor(from / 1.6); i * 1.6 < to; i++) box(i * 1.6 + 0.4, -0.4, 0.04, 0.11);
  ctx.fillStyle = "#222b54"; // the line along the middle of the road, and drains
  for (let i = Math.floor(from / 3.2) - 1; i * 3.2 < to; i++) {
    box(i * 3.2, -0.85, 1.7, 0.09);
    if (dice(i, 30, 4) === 0) for (let k = 0; k < 5; k++) box(i * 3.2 + 2 + k * 0.12, -0.52, 0.06, 0.1);
  }
  ctx.fillStyle = LAMP; // a lamp in a puddle
  ctx.globalAlpha = 0.16;
  for (let i = Math.floor(from / LAMP_EVERY) - 1; i * LAMP_EVERY < to; i++) box(i * LAMP_EVERY + 5.9, -0.66, 1.7, 0.07);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = EDGE;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

const lookOf = (o: Solid): StreetLook => (o as StreetThing).look;

function drawBehind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, round, disc, shape } = pen(ctx, o, view);
  ctx.fillStyle = ctx.strokeStyle = DECOR;
  ctx.lineWidth = 0.05 * view.scale;
  switch (lookOf(o)) {
    case "bin": round(w / 2 - 0.13, h - 0.04, 0.26, 0.12, 0.05); break; // the handle of its lid
    case "crates": for (let x = 0.13; x < w - 0.05; x += 0.135) disc(x, h + 0.02, 0.075); break;
    case "hydrant":
      round(0.05, h - 0.1, w - 0.1, 0.22, 0.1);
      box(w / 2 - 0.05, h + 0.1, 0.1, 0.07);
      for (const x of [-0.09, w - 0.02]) box(x, 0.29, 0.11, 0.16);
      break;
    case "bench": // its back
      for (const x of [0.15, w - 0.22]) box(x, h - 0.02, 0.07, 0.5);
      for (const y of [0.14, 0.33]) box(0.02, h + y, w - 0.04, 0.12);
      break;
    case "planter":
      for (let i = 0; i < 7; i++) {
        const x = (w * (i + 0.5)) / 7;
        const tall = 0.2 + dice(i + Math.round(o.x), 40, 4) * 0.06;
        shape(x - 0.05, h, x + (i - 3) * 0.04 - 0.05, h + tall, x + 0.06, h);
        if (i % 2) disc(x + (i - 3) * 0.04 - 0.04, h + tall, 0.06);
      }
      break;
    case "car": box(1.05, h, 1.5, 0.05); round(-0.05, 0.14, w + 0.1, 0.13, 0.05); break; // a roof rack and the bumpers
    case "stall": for (let heap = 0; heap * 0.62 + 0.55 < w; heap++) for (let k = 0; k < 3; k++) disc(0.24 + heap * 0.62 + k * 0.15, h + 0.01, 0.08); break;
    case "skip": // broken bricks and a board, low, because the cat runs over them
      shape(0.2, h, 0.7, h + 0.1, 1.2, h + 0.05, 1.7, h + 0.12, 2.3, h + 0.06, w - 0.2, h);
      for (const x of [-0.07, w - 0.05]) box(x, 1.15, 0.12, 0.16);
      break;
    case "van": box(0.5, h, 1.6, 0.05); round(-0.05, 0.16, w + 0.1, 0.14, 0.05); break;
    case "awning": for (const x of [0.12, w - 0.18]) box(x, h - 0.05, 0.06, 0.2); box(0, h + 0.09, w, 0.05); break; // what it hangs from
    case "shutter": for (const x of [-0.06, w]) box(x, -o.y, 0.06, o.y + h + 0.1); box(-0.06, h, w + 0.12, 0.14); break;
    case "barrier":
      for (const x of [0.2, w - 0.28]) box(x, -o.y, 0.08, o.y);
      for (const x of [0.24, w - 0.24]) disc(x, h + 0.06, 0.09); // its lamps
      break;
    case "lorry": // wheels, between which the cat slips along
      for (const x of [0.7, 1.4, w - 0.6]) disc(x, 0.13, 0.33);
      line(1.9, -0.06, w - 1.1, -0.06);
      break;
  }
}

function drawThing(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, round, disc, shape } = pen(ctx, o, view);
  const paint = (colour: string) => { ctx.fillStyle = colour; };
  const wheel = (x: number, radius: number) => {
    paint(DIM);
    disc(x, radius, radius);
    paint(PALE);
    disc(x, radius, radius * 0.55);
    paint(SOLID);
    disc(x, radius, radius * 0.18);
  };
  fillSolid(ctx, o, view);
  switch (lookOf(o)) {
    case "bin":
      box(0, h - 0.13, w, 0.05);
      for (let x = 0.09; x < w - 0.04; x += 0.105) box(x, 0.06, 0.04, h - 0.24);
      paint(SOLID);
      box(0.03, 0.3, w - 0.06, 0.05);
      break;
    case "crates":
      for (const y of [0.03, 0.27]) for (const x of [0.03, w / 2 + 0.015]) {
        paint(DETAIL);
        for (const up of [0, 0.075, 0.15]) box(x, y + up, w / 2 - 0.045, 0.05);
        paint(DIM);
        box(x + w / 4 - 0.05, y, 0.04, 0.2);
      }
      break;
    case "hydrant":
      paint(DETAIL);
      box(0, 0, w, 0.07);
      box(0, h - 0.13, w, 0.05);
      paint(PALE);
      disc(w / 2, 0.3, 0.11);
      paint(SOLID);
      disc(w / 2, 0.3, 0.05);
      break;
    case "bench":
      paint(DIM); // it is dark below the seat, between the legs
      box(0.3, 0, w - 0.6, h - 0.17);
      paint(PALE);
      box(0, h - 0.13, w, 0.07);
      paint(DETAIL);
      for (const x of [0.12, w - 0.24]) box(x, 0, 0.12, h - 0.15);
      break;
    case "planter":
      box(0, h - 0.11, w, 0.05);
      for (let x = 0.12; x + 0.2 < w; x += 0.33) box(x, 0.07, 0.24, h - 0.24);
      break;
    case "car": // drives to the right
      paint("#5d6fb3");
      shape(0.62, 0.62, 0.86, h - 0.1, 1.72, h - 0.1, 1.72, 0.62);
      shape(1.82, 0.62, 1.82, h - 0.1, 2.58, h - 0.1, 3.02, 0.62);
      paint("#8a9bdc"); // the moon in the glass
      shape(1.05, 0.62, 1.15, 0.62, 1.4, h - 0.1, 1.3, h - 0.1);
      shape(2.1, 0.62, 2.26, 0.62, 2.5, h - 0.1, 2.34, h - 0.1);
      line(1.77, 0.12, 1.77, 0.6);
      line(0.1, 0.56, w - 0.1, 0.56);
      paint(PALE);
      box(1.5, 0.47, 0.16, 0.035);
      box(2.75, 0.47, 0.16, 0.035);
      paint(LAMP);
      box(w - 0.15, 0.36, 0.12, 0.13);
      paint("#a5475c");
      box(0.03, 0.36, 0.09, 0.15);
      wheel(0.8, 0.27);
      wheel(3.15, 0.27);
      break;
    case "stall": // a striped cloth over the counter, and boxes below
      for (let k = 0; k * 0.3 < w - 0.01; k++) {
        paint(k % 2 ? "#6d80c9" : DETAIL);
        const wide = Math.min(0.3, w - k * 0.3);
        box(k * 0.3, h - 0.26, wide, 0.2);
        disc(k * 0.3 + wide / 2, h - 0.26, wide / 2);
      }
      paint(DIM);
      for (let x = 0.14; x + 0.6 < w; x += 0.7) { box(x, 0.04, 0.58, 0.32); paint(SOLID); box(x + 0.2, 0.22, 0.18, 0.05); paint(DIM); }
      break;
    case "skip": // of a builder
      paint(DIM);
      shape(0.12, h - 0.2, w - 0.12, h - 0.2, w - 0.5, 0.12, 0.5, 0.12);
      paint(DETAIL);
      box(0, h - 0.16, w, 0.07);
      ctx.lineWidth = 0.07 * view.scale;
      for (const k of [-1, -0.5, 0, 0.5, 1]) line(w / 2 + k * 1.2, h - 0.24, w / 2 + k * 0.92, 0.14);
      for (let k = 0; k < 4; k++) { paint(k % 2 ? PALE : "#8fa3e0"); box(w / 2 - 0.5 + k * 0.25, 0.72, 0.25, 0.2); }
      break;
    case "van": // of the baker
      paint("#5d6fb3");
      shape(2.95, 1.05, 2.95, h - 0.22, 3.5, h - 0.22, 3.86, 1.05);
      paint("#8a9bdc");
      shape(3.14, 1.05, 3.26, 1.05, 3.44, h - 0.22, 3.32, h - 0.22);
      line(2.82, 0.2, 2.82, h - 0.1);
      line(0.1, 0.62, w - 0.1, 0.62);
      paint(PALE);
      box(3, 0.82, 0.18, 0.04);
      paint("#8fa3e0"); // three loaves
      for (const x of [0.75, 1.15, 1.55]) shape(x, 0.95, x + 0.2, 0.95, x + 0.52, 1.5, x + 0.32, 1.5);
      paint(LAMP);
      box(w - 0.15, 0.48, 0.12, 0.17);
      paint("#a5475c");
      box(0.03, 0.48, 0.08, 0.24);
      wheel(0.75, 0.33);
      wheel(3.2, 0.33);
      break;
    case "awning": { // let down almost to the ground
      const stripe = w / 6;
      for (let k = 0; k < 6; k++) {
        paint(k % 2 ? DIM : "#5d6fb3");
        box(k * stripe, stripe / 2, stripe, h - 0.16 - stripe / 2);
        disc((k + 0.5) * stripe, stripe / 2, stripe / 2 - 0.002);
      }
      paint(SOLID);
      box(0, 0.36, w, 0.04);
      break;
    }
    case "shutter": // of a shop, not quite closed
      paint(DIM);
      for (let y = 0.17; y < h - 0.26; y += 0.13) box(0.04, y, w - 0.08, 0.1);
      paint(DETAIL);
      box(0, h - 0.24, w, 0.17);
      paint(PALE);
      box(0, 0.04, w, 0.09);
      box(w / 2 - 0.16, 0.2, 0.32, 0.05);
      break;
    case "barrier": // roadworks
      for (const y of [0.12, 0.68, 1.24]) for (let x = 0; x < w - 0.02; x += 0.4) {
        paint("#8fa3e0");
        shape(x, y, x + 0.2, y, x + 0.4, y + 0.34, x + 0.2, y + 0.34);
      }
      paint(LAMP);
      for (const x of [0.24, w - 0.24]) round(x - 0.07, h - 0.13, 0.14, 0.09, 0.03);
      break;
    case "lorry": // drives to the right
      paint(DIM);
      box(0.08, 0.2, 3.62, h - 0.32);
      paint("#5d6fb3");
      shape(4.05, 0.78, 4.05, h - 0.32, 4.62, h - 0.32, 4.86, 0.78);
      paint("#8a9bdc");
      shape(4.24, 0.78, 4.36, 0.78, 4.54, h - 0.32, 4.42, h - 0.32);
      paint(DETAIL);
      box(3.76, 0, 0.1, h);
      box(0, 0.07, w, 0.05);
      box(4.1, 0.55, 0.2, 0.05);
      paint("#8fa3e0"); // somebody moves house
      shape(1.1, 0.95, 1.75, 1.42, 2.4, 0.95);
      box(1.25, 0.45, 1, 0.52);
      paint(DIM);
      box(1.65, 0.45, 0.22, 0.34);
      paint(LAMP);
      box(w - 0.14, 0.24, 0.11, 0.17);
      paint("#a5475c");
      box(0.03, 0.24, 0.08, 0.2);
      break;
  }
  lightSolid(ctx, o, view);
}

/** Past the fronts of a sleeping street, for as long as the cat gets away. */
export const onTheStreet: Scenery = {
  catAt: 0.36,
  background(ctx, view) {
    // The wall hides more than half of what is behind it, and painting the sky is the slowest part of a frame.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, view.width, Math.ceil(view.py(WALL_TOP)) + 1);
    ctx.clip();
    drawSky(ctx, view);
    drawHorizon(ctx, view);
    drawHouses(ctx, view);
    ctx.restore();
    drawWall(ctx, view);
  },
  goal() {}, // nobody gets there
  floor: drawPavement,
  behind: drawBehind,
  solid: drawThing,
};
