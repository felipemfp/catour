import type { Solid } from "../game/types";
import { DECOR, DETAIL, EDGE, fillSolid, FLOOR, lightSolid, pen, SOLID, type Scenery, type View } from "./scenery";

/** What a solid is, so that it can be drawn. The simulation ignores `look`. */
export type RoofLook =
  | "roof" | "parapet" | "hut" | "chimney" | "planter" | "skylight" | "vent" | "aircon"
  | "sign" | "tank" | "duct" | "sheet" | "plank";
export interface RoofThing extends Solid { look: RoofLook }

/** Somebody is still awake. */
const LAMP = "#f3dfa6";
const [FAR, MID, NEAR] = ["#8ea1e0", "#7489cd", "#5b6db2"];
/** Windows without light, one colour for each row of houses. */
const [MID_DARK, NEAR_DARK] = ["#6679bd", "#4c5da0"];
/** Rows of tiles on the nearest roofs. */
const TILES = "#5365aa";

/** The roofs of the nearest houses, by first letter: gable, dormer, tank, aerial. Never two alike in a row. */
const ROOFS = "gtdagadt";

/** Always the same number from 0 to n - 1 for the same place, so that nothing flickers. */
const dice = (i: number, salt: number, n: number) => (Math.imul(i * 31 + salt * 1013 + 7, 0x9e3779b1) >>> 16) % n;

/** One row of houses, further away the slower it moves. Draws from the left edge of each place. */
function row(view: View, speed: number, every: number, draw: (i: number, x: number, py: (y: number) => number) => void): void {
  const { left, scale, width, pixels } = view;
  const camera = (view.py(0) - pixels) / scale + 1;
  const py = (y: number) => pixels - (y - camera * speed + 1) * scale;
  const shift = left * speed;
  // One more on each side, because roofs and aerials reach beyond their place.
  for (let i = Math.floor(shift / every) - 1; (i - 1) * every < shift + width / scale; i++) draw(i, (i * every - shift) * scale, py);
}

function drawSky(ctx: CanvasRenderingContext2D, view: View): void {
  const { width, pixels, scale } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, pixels);
  sky.addColorStop(0, "#4f68bf");
  sky.addColorStop(0.75, "#b4c6f8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, pixels);
  ctx.fillStyle = "#fbfcff";
  row(view, 0.03, 0.55, (i, x, py) => {
    const size = Math.max(1, (0.02 + dice(i, 2, 3) * 0.008) * scale);
    ctx.fillRect(x, py(2.8 + dice(i, 1, 24) / 10), size, size);
  });
  // So far away that it stays put, between the score and the buttons.
  const camera = (view.py(0) - pixels) / scale + 1;
  for (const [radius, alpha] of [[1.05, 0.14], [0.8, 0.2], [0.55, 1]] as const) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(width * 0.47, pixels - (4.95 - camera * 0.01) * scale, radius * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thin clouds, some across the moon.
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#dfe7ff";
  row(view, 0.045, 3.7, (i, x, py) => {
    const y = 3.1 + dice(i, 3, 14) / 10;
    ctx.beginPath();
    ctx.roundRect(x, py(y), (1.6 + dice(i, 4, 10) / 10) * scale, 0.09 * scale, 0.045 * scale);
    ctx.roundRect(x + 0.5 * scale, py(y + 0.13), (0.8 + dice(i, 5, 8) / 10) * scale, 0.08 * scale, 0.04 * scale);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

/** The city, down to the bottom of the screen. */
function drawCity(ctx: CanvasRenderingContext2D, view: View): void {
  const { scale, pixels } = view;
  ctx.fillStyle = FAR;
  row(view, 0.08, 0.8, (i, x, py) => {
    const top = 1.7 + dice(i, 6, 14) / 10;
    ctx.fillRect(x, py(top), 0.82 * scale, pixels - py(top));
    if (dice(i, 7, 5) === 0) ctx.fillRect(x + 0.35 * scale, py(top + 0.45), 0.04 * scale, 0.5 * scale);
  });
  row(view, 0.25, 1.9, (i, x, py) => {
    const top = 1.3 + dice(i, 8, 13) / 10;
    ctx.fillStyle = MID;
    ctx.fillRect(x, py(top), 1.94 * scale, pixels - py(top));
    if (dice(i, 9, 3) === 0) ctx.fillRect(x + 0.3 * scale, py(top + 0.3), 0.55 * scale, 0.32 * scale);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = dice(i, 20 + k, 6) === 0 ? LAMP : MID_DARK;
      ctx.fillRect(x + (0.28 + (k % 3) * 0.55) * scale, py(top - 0.25 - Math.floor(k / 3) * 0.5), 0.22 * scale, 0.28 * scale);
    }
  });
  row(view, 0.6, 4.4, (i, x, py) => drawHouse(ctx, i, x, py, view));
}

/** A house of the nearest row, so low that the cat looks out over its roof: one of four kinds, with something on top. */
function drawHouse(ctx: CanvasRenderingContext2D, i: number, x: number, py: (y: number) => number, { scale, pixels }: View): void {
  const top = 0.1 + dice(i, 10, 5) / 10;
  const box = (bx: number, y: number, w: number, h: number) => ctx.fillRect(x + bx * scale, py(top + y + h), w * scale, h * scale);
  const shape = (...corners: number[]) => {
    ctx.beginPath();
    for (let k = 0; k < corners.length; k += 2) ctx.lineTo(x + corners[k]! * scale, py(top + corners[k + 1]!));
    ctx.fill();
  };
  ctx.fillStyle = NEAR;
  ctx.fillRect(x, py(top), 4.44 * scale, pixels - py(top));
  const kind = ROOFS.charAt(i & 7);
  if (kind === "g") { // a gable and a chimney
    box(3, 0.4, 0.4, 0.95);
    box(2.95, 1.3, 0.5, 0.07);
    shape(-0.15, 0, 2.2, 1.3, 4.55, 0, 4.4, -0.1, 0, -0.1);
    ctx.fillStyle = TILES;
    for (const [y, half] of [[0.28, 1.65], [0.58, 1.15], [0.88, 0.62]] as const) box(2.2 - half, y, half * 2, 0.03);
  } else if (kind === "d") { // a steep roof with a window in it
    box(0.9, 0.9, 0.35, 0.6);
    shape(-0.1, 0, 0.5, 1.05, 3.9, 1.05, 4.5, 0, 4.4, -0.1, 0, -0.1);
    ctx.fillStyle = TILES;
    for (const [y, from] of [[0.27, 0.12], [0.54, 0.28], [0.81, 0.44]] as const) box(from, y, 4.4 - from * 2, 0.03);
    ctx.fillStyle = NEAR;
    box(2.15, 0.2, 0.9, 0.95);
    shape(1.98, 1.1, 2.6, 1.55, 3.22, 1.1);
    ctx.fillStyle = dice(i, 12, 3) ? NEAR_DARK : LAMP;
    box(2.38, 0.42, 0.44, 0.5);
  } else if (kind === "t") { // a flat roof with a water tank
    box(-0.05, -0.1, 4.5, 0.2);
    box(1, 0, 0.07, 0.6);
    box(1.9, 0, 0.07, 0.6);
    box(0.9, 0.55, 1.15, 0.75);
    shape(0.8, 1.27, 1.475, 1.65, 2.15, 1.27);
  } else { // a flat roof with an aerial
    box(-0.05, -0.1, 4.5, 0.2);
    box(0.6, 0, 0.9, 0.5);
    aerial(box, 3.1, 0, 1.3);
  }
}

type Box = (x: number, y: number, w: number, h: number) => void;
/** For television, pointing to the right: rods across a bar. */
function aerial(box: Box, x: number, y: number, tall: number): void {
  box(x, y, 0.045, tall);
  box(x - 0.35, y + tall - 0.14, 0.8, 0.035);
  for (const [k, rod] of [0.42, 0.34, 0.28, 0.22].entries()) box(x - 0.35 + k * 0.25, y + tall - 0.12 - rod / 2, 0.03, rod);
}

function railing(box: Box, x: number, y: number): void {
  for (let k = 0; k <= 4; k++) box(x + k * 0.6, y, 0.04, 0.6);
  box(x, y + 0.58, 2.44, 0.05);
  box(x, y + 0.3, 2.44, 0.03);
}

/** One floor of windows below the edge of a roof. */
function facade(ctx: CanvasRenderingContext2D, box: Box, from: number, to: number, y: number, tall: number, every: number, seed: number): void {
  for (let i = Math.ceil(from / every); i * every + 0.65 < to; i++) {
    const x = i * every;
    ctx.fillStyle = dice(i + seed, 60, 5) === 0 ? LAMP : DETAIL;
    box(x, y, 0.65, tall);
    ctx.fillStyle = SOLID;
    box(x + 0.3, y, 0.05, tall);
    box(x, y + tall * 0.56, 0.65, 0.05);
  }
}

interface LowThing { x: number; rails: boolean }
/** What stands on the low roofs only for the looks: something every nine metres, but not where an obstacle is. */
function lowThings(solids: readonly Solid[]): LowThing[] {
  const obstacles = solids.filter((o) => o.y < 1 && !o.clingable);
  const end = Math.max(...solids.map((o) => o.x + o.w));
  const things: LowThing[] = [];
  for (let i = -3; i * 9 < end; i++) {
    const thing = { x: i * 9 + dice(i, 40, 30) / 10, rails: dice(i, 41, 3) > 0 };
    if (!obstacles.some((o) => o.x < thing.x + 2.6 && o.x + o.w > thing.x - 0.5)) things.push(thing);
  }
  return things;
}

/** The low roofs that everything stands on, with the windows of the top floor below the edge. */
function drawRoofFloor(ctx: CanvasRenderingContext2D, view: View, things: readonly LowThing[]): void {
  const { px, py, left, right, scale, width, pixels } = view;
  ctx.fillStyle = DECOR;
  const box: Box = (x, y, w, h) => ctx.fillRect(px(x), py(y + h), w * scale, h * scale);
  for (const { x, rails } of things) {
    if (x > right + 1 || x < left - 3) continue;
    if (rails) railing(box, x, 0);
    else aerial(box, x, 0, 1.7); // lower than the high roofs, or its tip would show above them
  }
  if (py(0) >= pixels) return;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = DETAIL;
  ctx.fillRect(0, py(-0.13), width, 0.06 * scale);
  for (let x = Math.floor(left / 0.4) * 0.4; x < right; x += 0.4) box(x, -0.27, 0.1, 0.1);
  facade(ctx, box, left - 1, right + 1, -1.35, 0.9, 1.9, 0);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = EDGE;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

/** An attic with its window wide open and the light on: home. */
function drawHome(ctx: CanvasRenderingContext2D, view: View, x: number, floor: number): void {
  if (x - 4 > view.right || x + 6 < view.left) return;
  const { scale, py } = view;
  const { box, shape } = pen(ctx, { x: x - 1.6, y: floor, w: 0, h: 0 }, view);
  const [wide, tall] = [3.7, 1.75];
  ctx.fillStyle = DECOR;
  box(-0.9, 0, wide + 1.8, 2.1);
  shape(-1.3, 2.05, wide / 2, 3.02, wide + 1.3, 2.05);
  box(wide - 0.2, 2.2, 0.42, 0.75);
  const light = ctx.createLinearGradient(0, py(floor + tall), 0, py(floor));
  light.addColorStop(0, "#f0cf86");
  light.addColorStop(1, "#fff3cf");
  ctx.fillStyle = light;
  box(0, 0, wide, tall);
  ctx.beginPath();
  ctx.arc(view.px(x - 1.6 + wide / 2), py(floor + 2.4), 0.21 * scale, 0, Math.PI * 2);
  ctx.fill();
  // Inside: a hanging lamp and a shelf with books.
  ctx.fillStyle = "#c99f58";
  box(wide * 0.62, 1.4, 0.03, 0.35);
  shape(wide * 0.62 - 0.27, 1.2, wide * 0.62 - 0.1, 1.45, wide * 0.62 + 0.13, 1.45, wide * 0.62 + 0.3, 1.2);
  box(2.75, 0.85, 0.8, 0.06);
  for (const [k, h] of [0.3, 0.36, 0.26, 0.33].entries()) box(2.82 + k * 0.15, 0.91, 0.1, h);
  // The window's two wings, opened to the sides.
  ctx.fillStyle = "#26315f";
  for (const wing of [-0.62, wide]) {
    box(wing, 0, 0.62, 0.08);
    box(wing, tall - 0.08, 0.62, 0.08);
    box(wing, 0, 0.07, tall);
    box(wing + 0.55, 0, 0.07, tall);
    box(wing, tall / 2, 0.62, 0.06);
  }
  box(-0.7, tall, wide + 1.4, 0.1);
}

const KIND_EVERY = 3;
/** Neighbouring roofs of the level get different numbers from 0 to 3. */
const roofKind = (o: Solid) => Math.floor(o.x / KIND_EVERY) % 4;

function drawBehind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, shape, round, disc } = pen(ctx, o, view);
  ctx.fillStyle = DECOR;
  const legs = () => { for (const x of [0.12, w - 0.22]) box(x, -0.2, 0.1, 0.25); };
  switch ((o as RoofThing).look) {
    case "chimney":
      for (let x = 0.08; x < w - 0.15; x += 0.24) box(x, h, 0.16, 0.24);
      break;
    case "planter":
      for (let i = 0; i < 5; i++) {
        const x = (w * (i + 0.5)) / 5;
        shape(x - 0.04, h, x + (i - 2) * 0.09 - 0.07, h + 0.28 + (i % 2) * 0.16, x + 0.06, h);
      }
      break;
    case "vent": box(w / 2 - 0.08, h, 0.16, 0.12); round(w / 2 - 0.22, h + 0.1, 0.44, 0.26, 0.13); break;
    case "hut": box(w - 0.7, h, 0.05, 0.9); box(w - 1, h + 0.75, 0.65, 0.04); box(0.4, h, 0.5, 0.3); break;
    case "sign":
      legs();
      for (let x = 0.3; x < w; x += 0.6) { box(x, h, 0.04, 0.2); box(x - 0.14, h + 0.18, 0.2, 0.07); }
      break;
    case "tank": legs(); shape(-0.12, h, w / 2, h + 0.55, w + 0.12, h); disc(w / 2, h + 0.55, 0.06); break;
    case "duct": legs(); box(w * 0.7, h, 0.3, 0.4); box(w * 0.7 - 0.08, h + 0.36, 0.46, 0.08); break;
    case "sheet": // on its line, between two poles
      box(-0.75, -1, 0.07, h + 1.1);
      box(-0.75, h, w + 0.9, 0.04);
      break;
    case "plank":
      for (let x = 0.15; x < w; x += (w - 0.4) / 2) box(x, -o.y, 0.08, o.y);
      box(0.2, -0.32, w - 0.4, 0.03);
      for (let x = 0.7, i = Math.round(o.x); x < w - 0.8; x += 0.85, i++) { // washing
        if (dice(i, 50, 3) === 0) { shape(x, -0.3, x + 0.6, -0.3, x + 0.6, -0.5, x + 0.48, -0.48, x + 0.48, -0.95, x + 0.12, -0.95, x + 0.12, -0.48, x, -0.5); }
        else if (dice(i, 50, 3) === 1) { box(x, -0.95, 0.22, 0.65); box(x + 0.26, -0.95, 0.22, 0.65); box(x, -0.5, 0.48, 0.2); }
        else box(x + 0.05, -0.8, 0.5, 0.5);
      }
      break;
    case "roof": // nothing near its edge, where the cat lands
      for (let x = 5, i = roofKind(o); x + 4 < w && o.x + x < view.right + 1; x += 15.7, i++) {
        if (i % 4 === 0) aerial(box, x + 0.5, h, 1.6);
        else if (i % 4 === 1) railing(box, x, h);
        else if (i % 4 === 2) for (const [k, tall] of [0.55, 0.8, 0.45].entries()) { box(x + k * 0.5, h, 0.1, tall); box(x + k * 0.5 - 0.06, h + tall, 0.22, 0.07); }
        else { // a dish
          box(x + 1, h, 0.06, 1.12);
          shape(x + 0.72, h + 0.45, x + 0.62, h + 0.75, x + 0.8, h + 1.05, x + 1.1, h + 1.2, x + 1.13, h + 1.08);
          box(x + 0.72, h + 0.95, 0.04, 0.2);
        }
      }
      break;
  }
}

function drawThing(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, disc, shape } = pen(ctx, o, view);
  const { px, py, scale } = view;
  const frame = (x: number, y: number, bw: number, bh: number) => ctx.strokeRect(px(o.x + x), py(o.y + y + bh), bw * scale, bh * scale);
  const bricks = (every: number) => {
    for (let y = every, odd = 0; y < h - 0.02; y += every, odd++) {
      line(0.03, y, w - 0.03, y);
      for (let x = odd % 2 ? 0.25 : 0.5; x < w - 0.05; x += 0.5) line(x, y - every, x, y);
    }
  };
  fillSolid(ctx, o, view);
  switch ((o as RoofThing).look) {
    case "roof": {
      const kind = roofKind(o);
      box(0, h - 0.22, w, 0.05);
      if (kind % 2) for (let x = Math.max(0.1, Math.floor((view.left - o.x) / 0.4) * 0.4 + 0.1); x < w - 0.1 && o.x + x < view.right; x += 0.4) box(x, h - 0.36, 0.1, 0.1);
      const from = Math.max(0.45, view.left - o.x - 1);
      const to = Math.min(w - 0.2, view.right - o.x + 1);
      facade(ctx, box, from, to, 0.45, [0.8, 0.95, 0.65, 0.85][kind]!, [1.6, 2.1, 1.3, 1.8][kind]!, Math.round(o.x));
      break;
    }
    case "parapet": bricks(0.25); break;
    case "chimney": bricks(0.13); box(0, h - 0.1, w, 0.07); break;
    case "hut":
      frame(0.35, 0.04, 0.85, 1.5);
      disc(1.05, 0.75, 0.04);
      for (let y = 0.8; y < 1.4; y += 0.14) line(1.7, y, 2.6, y);
      box(0, h - 0.18, w, 0.05);
      ctx.fillStyle = LAMP;
      box(0.68, 1.62, 0.2, 0.09);
      break;
    case "planter": box(0, h - 0.12, w, 0.05); for (let x = 0.14; x < w; x += 0.14) line(x, 0.04, x, h - 0.12); break;
    case "skylight": {
      const panes = Math.round(w / 0.75);
      const wide = (w - 0.2) / panes;
      for (let i = 0; i < panes; i++) {
        // Dark glass with the moon in it. A lit one would look like the windows that the cat runs past.
        const x = 0.14 + i * wide;
        ctx.fillStyle = DETAIL;
        box(x, 0.12, wide - 0.08, h - 0.24);
        ctx.fillStyle = "#5d6fb3";
        shape(x + 0.1, 0.12, x + 0.2, 0.12, x + 0.42, h - 0.12, x + 0.32, h - 0.12);
      }
      break;
    }
    case "vent": for (let y = 0.1; y < h - 0.06; y += 0.09) line(0.08, y, w - 0.08, y); break;
    case "aircon":
      ctx.beginPath();
      ctx.arc(px(o.x + w * 0.38), py(o.y + h / 2), h * 0.33 * scale, 0, Math.PI * 2);
      ctx.stroke();
      line(w * 0.38 - h * 0.23, h * 0.27, w * 0.38 + h * 0.23, h * 0.73);
      line(w * 0.38 - h * 0.23, h * 0.73, w * 0.38 + h * 0.23, h * 0.27);
      for (let y = 0.1; y < h - 0.06; y += 0.09) line(w * 0.72, y, w - 0.06, y);
      break;
    case "sign": { // an advertisement for fish
      frame(0.1, 0.1, w - 0.2, h - 0.2);
      const [x, y] = [w / 2 - 0.12, h / 2];
      ctx.fillStyle = "#8296da";
      ctx.beginPath();
      ctx.ellipse(px(o.x + x), py(o.y + y), 0.45 * scale, 0.24 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      shape(x + 0.36, y, x + 0.72, y + 0.25, x + 0.72, y - 0.25);
      ctx.fillStyle = SOLID;
      disc(x - 0.24, y + 0.06, 0.045);
      ctx.fillStyle = DETAIL;
      box(w / 2 - 0.5, 0.26, 1, 0.07);
      break;
    }
    case "tank":
      ctx.strokeStyle = "#1b2243";
      for (let x = 0.32; x < w - 0.1; x += 0.32) line(x, 0.03, x, h);
      for (const y of [0.3, 1.4]) box(0, y, w, 0.05);
      box(w - 0.4, 0.45, 0.05, 0.85); // how full it is
      box(w - 0.46, 0.8, 0.17, 0.05);
      break;
    case "duct": for (let x = 0.3; x < w; x += 0.45) box(x, 0, 0.07, h); line(0, h * 0.72, w, h * 0.72); break;
    case "sheet": for (let x = 0.13; x < w; x += 0.18) line(x, 0.04, x + 0.03, h); line(0, 0.2, w, 0.2); break;
  }
  lightSolid(ctx, o, view);
}

/** Over the roofs of the city, outdoors. */
export function overTheRoofs(solids: readonly Solid[]): Scenery {
  const things = lowThings(solids);
  return {
    background(ctx, view) {
      drawSky(ctx, view);
      drawCity(ctx, view);
    },
    goal: drawHome,
    floor: (ctx, view) => drawRoofFloor(ctx, view, things),
    behind: drawBehind,
    solid: drawThing,
  };
}
