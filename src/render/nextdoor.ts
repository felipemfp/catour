import type { Level, Solid } from "../game/types";
import { DECOR, DETAIL, dice, EDGE, farWall, fillSolid, FLOOR, FOLD, LAMP, lightSolid, pen, SOLID, type FarWall, type Scenery, type View } from "./scenery";

/** What a solid is, so that it can be drawn. The simulation ignores `look`. */
export type HomeLook =
  | "pouf" | "books" | "globe" | "parcel" | "shoes" // to leap over, on foot
  | "planter" | "amp" | "drum" | "toolbox" | "fan" | "radio" | "toaster" | "bottles" | "scales" // to leap over from a vacuum
  | "aquarium" | "speakers" | "records" | "workshelf" | "spools" | "china" | "spices" // to duck under on a vacuum
  | "oven" | "coats" // to slip under
  | "trunks" | "counter"
  | "carpet" | "shelf";
export interface HomeThing extends Solid { look: HomeLook }

/** The back wall is further away, so it moves slower, also upwards. */
const FAR = 0.6;
const BAY = 3.4;
const ROOF = 4.7;

/** On the wall, darker and lighter than the wallpaper of any room. */
const [SHADE, DEEP] = ["rgba(38, 50, 112, 0.22)", "rgba(38, 50, 112, 0.42)"];
const [PALE, PALER] = ["rgba(176, 196, 255, 0.2)", "rgba(190, 208, 255, 0.38)"];
/** Lines on dark things that need more than one shade. */
const [DIM, SOFT] = ["#1d2549", "#46538c"];

type Bay = "window" | "plants" | "fish" | "books" | "guitars" | "sleeves" | "maps" | "cats" | "tools" | "wheels" | "plates" | "pans" | "hooks" | "mirror";
/** The rooms: up to so many metres along the level, these come in turn along the back wall. */
const ROOMS: readonly [to: number, wall: string, ...bays: Bay[]][] = [
  [86, "#4f7699", "plants", "window", "fish", "window"],
  [120, "#6168a8", "books", "window", "books"],
  [195, "#6a67a8", "guitars", "window", "sleeves"],
  [242, "#5672a8", "cats", "window", "maps"],
  [320, "#55769c", "tools", "window", "wheels"],
  [412, "#587fa8", "plates", "window", "pans"],
  [Infinity, "#5f6eb0", "hooks", "mirror", "cats"],
];
const roomAt = (i: number) => ROOMS.findIndex(([to]) => (i * BAY) / FAR < to);
const bayAt = (i: number): Bay => {
  const [, , ...bays] = ROOMS[roomAt(i)]!;
  return bays[((i % bays.length) + bays.length) % bays.length]!;
};

function drawBackWall(ctx: CanvasRenderingContext2D, view: View): void {
  const wall = farWall(ctx, view, FAR);
  const { box, at, from: start, to: end } = wall;
  const [from, to] = [Math.floor(start / BAY) - 1, Math.ceil(end / BAY)];
  for (let i = from; i <= to; i++) {
    const x = i * BAY;
    ctx.fillStyle = ROOMS[roomAt(i)]![1];
    ctx.fillRect(at(x), 0, at(x + BAY) - at(x), view.pixels);
    // Striped wallpaper above, wooden panels below.
    ctx.fillStyle = "rgba(38, 50, 112, 0.07)";
    for (let k = 0; k < 4; k++) box(x + 0.2125 + k * 0.85, 1.05, 0.425, ROOF - 1.05);
    ctx.fillStyle = SHADE;
    box(x, -1, BAY, 2); // to below the floor, which sinks faster when the camera rises
    box(x, -1, BAY, 1.16);
    ctx.fillStyle = PALE;
    for (let k = 0; k < 4; k++) box(x + 0.12 + k * 0.85, 0.28, 0.61, 0.56);
    box(x, 1, BAY, 0.07);
  }
  for (let i = from; i <= to; i++) drawBay(wall, i, bayAt(i));
  // Between two rooms: a wide door frame, seen from the side.
  for (let i = from; i <= to; i++) {
    if (roomAt(i) === roomAt(i - 1)) continue;
    const x = i * BAY;
    ctx.fillStyle = "#4a5c98";
    box(x - 0.28, -1, 0.56, ROOF + 1);
    ctx.fillStyle = DEEP;
    box(x - 0.28, -1, 0.06, ROOF + 1);
    box(x + 0.22, -1, 0.06, ROOF + 1);
    box(x - 0.28, -1, 0.56, 1.2);
  }
  // The ceiling and its moulding.
  ctx.fillStyle = "#3b4d86";
  ctx.fillRect(0, 0, view.width, Math.max(0, wall.py(ROOF)));
  ctx.fillStyle = SHADE;
  box(from * BAY, ROOF - 0.16, (to - from + 1) * BAY, 0.16);
}

/** One piece of the back wall: a window, or what this room is about. */
function drawBay({ ctx, box, at, py, scale }: FarWall, i: number, kind: Bay): void {
  const x = i * BAY;
  const paint = (colour: string) => { ctx.fillStyle = ctx.strokeStyle = colour; };
  const disc = (dx: number, y: number, radius: number) => {
    ctx.beginPath();
    ctx.arc(at(x + dx), py(y), radius * scale, 0, Math.PI * 2);
    ctx.fill();
  };
  const ring = (dx: number, y: number, radius: number, thick: number) => {
    ctx.lineWidth = thick * scale;
    ctx.beginPath();
    ctx.arc(at(x + dx), py(y), radius * scale, 0, Math.PI * 2);
    ctx.stroke();
  };
  const shape = (...corners: number[]) => {
    ctx.beginPath();
    for (let k = 0; k < corners.length; k += 2) ctx.lineTo(at(x + corners[k]!), py(corners[k + 1]!));
    ctx.fill();
  };
  const goods = (k: number, row: number) => paint([PALE, PALER, SHADE, PALE][dice(i * 40 + k, 5 + row, 4)]!);

  /** Bare wall again, without the panels, which would show through what stands here. */
  const clear = (dx: number, w: number) => { paint(ROOMS[roomAt(i)]![1]); box(x + dx, -1, w, 2.07); };

  switch (kind) {
    case "window": { // tall, with a round top
      const arch = (grow: number) => {
        ctx.beginPath();
        ctx.moveTo(at(x + 0.8 - grow), py(1.3 - grow));
        ctx.lineTo(at(x + 0.8 - grow), py(2.8));
        ctx.arc(at(x + 1.7), py(2.8), at(x + 1.7) - at(x + 0.8 - grow), Math.PI, 0);
        ctx.lineTo(at(x + 1.7) * 2 - at(x + 0.8 - grow), py(1.3 - grow));
        ctx.fill();
      };
      paint("#46589a");
      arch(0.1);
      paint("#98aeee");
      arch(0);
      paint("#7d94d8"); // roofs
      for (let k = 0; k < 3; k++) box(x + 0.8 + k * 0.6, 1.3, 0.6, 0.35 + dice(i * 3 + k, 2, 5) * 0.14);
      paint(LAMP);
      if (dice(i, 3, 2)) box(x + 1 + dice(i, 4, 2) * 0.6, 1.42, 0.12, 0.15);
      paint("#46589a");
      box(x + 1.67, 1.3, 0.06, 2.4);
      box(x + 0.8, 2.3, 1.8, 0.07); // not at the height of the shelves that the cat runs on
      box(x + 0.6, 1.16, 2.2, 0.1);
      paint("rgba(214, 226, 255, 0.13)"); // moonlight on the wall below
      shape(0.8, 1.16, 2.6, 1.16, 1.67, -1, -0.13, -1);
      break;
    }
    case "plants": // on three boards, and one hanging
      for (const [row, y] of [1.35, 2.2, 3.05].entries()) {
        paint(DEEP);
        box(x + 0.3, y - 0.07, 2.8, 0.07);
        for (let k = 0; k < 4; k++) {
          const cx = 0.65 + k * 0.7;
          const kindOf = dice(i * 4 + k, 10 + row, 3);
          paint("rgba(48, 92, 116, 0.55)");
          if (kindOf === 0) for (const lean of [-0.2, -0.07, 0.07, 0.2]) shape(cx - 0.04, y + 0.18, cx + 0.04, y + 0.18, cx + lean, y + 0.62);
          else if (kindOf === 1) disc(cx, y + 0.36, 0.21);
          else { box(x + cx - 0.02, y + 0.15, 0.04, 0.3); disc(cx - 0.09, y + 0.35, 0.09); disc(cx + 0.09, y + 0.45, 0.09); }
          paint(PALER);
          box(x + cx - 0.12, y, 0.24, 0.19);
        }
      }
      break;
    case "fish": // a tank on a sideboard
      clear(0.35, 2.7);
      paint(DEEP);
      box(x + 0.35, -1, 2.7, 2.2);
      paint(PALE);
      for (const dx of [0.45, 1.33, 2.21]) box(x + dx, 0.12, 0.76, 0.96);
      paint("#7fb2dc");
      box(x + 0.5, 1.2, 2.4, 1.2);
      paint("#6a9bc9");
      box(x + 0.5, 1.2, 2.4, 0.14);
      for (const dx of [0.8, 1.02, 2.5]) box(x + dx, 1.3, 0.05, 0.45 + dice(i + Math.round(dx * 9), 13, 4) * 0.12);
      paint("#4f76ac");
      for (let k = 0; k < 4; k++) {
        if (dice(i * 4 + k, 54, 4) === 0) continue; // behind the weeds
        const [dx, y, way] = [0.85 + k * 0.52 + dice(i * 4 + k, 51, 4) * 0.05, 1.55 + dice(i * 4 + k, 52, 5) * 0.15, dice(i * 4 + k, 53, 2) * 2 - 1];
        ctx.beginPath();
        ctx.ellipse(at(x + dx), py(y), 0.13 * scale, 0.07 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
        shape(dx - way * 0.1, y, dx - way * 0.22, y + 0.08, dx - way * 0.22, y - 0.08);
      }
      paint("#46589a");
      box(x + 0.42, 2.4, 2.56, 0.12);
      break;
    case "books":
      clear(0.1, 3.2);
      paint(SHADE);
      box(x + 0.1, -1, 3.2, 5);
      paint(DEEP);
      for (const dx of [0.1, 1.67, 3.22]) box(x + dx, -1, 0.08, 5);
      for (let row = 0; row < 6; row++) {
        const y = 0.12 + row * 0.65;
        paint(DEEP);
        box(x + 0.18, y - 0.06, 3.04, 0.06);
        for (let k = 0; k < 18; k++) {
          if (!dice(i * 18 + k, 15 + row, 9)) continue;
          goods(k >> 1, row);
          box(x + 0.21 + k * 0.166 + (k > 8 ? 0.06 : 0), y, 0.12, 0.34 + dice(k + i, 22 + row, 4) * 0.05);
        }
      }
      paint(DEEP);
      box(x + 0.05, 3.98, 3.3, 0.1);
      break;
    case "guitars":
      for (const [k, dx] of [0.65, 1.7, 2.75].entries()) {
        paint(DEEP);
        box(x + dx - 0.035, 2.2, 0.07, 1.2);
        box(x + dx - 0.07, 3.4, 0.14, 0.24);
        disc(dx, 1.95, 0.2);
        disc(dx, 1.62, 0.27);
        paint(PALER);
        if (k === 1) box(x + dx - 0.12, 1.6, 0.24, 0.05);
        else disc(dx, 1.82, 0.08);
      }
      break;
    case "sleeves": // records in frames, above more records
      for (let k = 0; k < 6; k++) {
        const [dx, y] = [0.35 + (k % 3) * 0.95, k > 2 ? 2.65 : 1.7];
        paint(SHADE);
        box(x + dx, y, 0.8, 0.8);
        paint(k % 2 ? DEEP : PALER);
        disc(dx + 0.4, y + 0.4, 0.31);
        paint(k % 2 ? PALER : DEEP);
        disc(dx + 0.4, y + 0.4, 0.1);
      }
      break;
    case "maps":
      paint(PALE);
      box(x + 0.4, 1.5, 2.6, 1.7);
      paint(SHADE);
      shape(0.6, 2.9, 1.1, 3, 1.35, 2.7, 1.05, 2.45, 1.1, 2.05, 0.95, 1.75, 0.8, 2.3);
      shape(1.55, 2.95, 2.1, 3.02, 2.75, 2.9, 2.6, 2.5, 2.2, 2.45, 1.95, 1.9, 1.75, 2.4);
      disc(2.6, 1.95, 0.14);
      paint(DEEP);
      box(x + 0.33, 3.2, 2.74, 0.08);
      box(x + 0.33, 1.44, 2.74, 0.08);
      break;
    case "cats": // somebody here loves cats as well
      for (const [k, dx] of [0.3, 1.35, 2.4].entries()) {
        const y = k === 1 ? 2.05 : 1.75;
        paint(DEEP);
        box(x + dx, y, 0.75, 1);
        paint(PALER);
        box(x + dx + 0.07, y + 0.07, 0.61, 0.86);
        paint("#46589a");
        disc(dx + 0.375, y + 0.5, 0.17);
        shape(dx + 0.21, y + 0.55, dx + 0.22, y + 0.78, dx + 0.36, y + 0.64);
        shape(dx + 0.54, y + 0.55, dx + 0.53, y + 0.78, dx + 0.39, y + 0.64);
        shape(dx + 0.12, y + 0.07, dx + 0.63, y + 0.07, dx + 0.5, y + 0.4, dx + 0.25, y + 0.4);
      }
      break;
    case "tools":
      paint(PALE);
      box(x + 0.3, 1.5, 2.8, 1.8);
      paint(DEEP);
      box(x + 0.55, 2.2, 0.07, 0.65); // a hammer
      box(x + 0.42, 2.82, 0.36, 0.16);
      shape(1.05, 2.95, 1.35, 2.95, 1.28, 2, 1.12, 2); // a saw
      box(x + 1.05, 2.92, 0.32, 0.2);
      box(x + 1.72, 2.1, 0.08, 0.8); // a spanner
      disc(1.76, 2.95, 0.13);
      disc(1.76, 2.1, 0.1);
      ring(2.5, 2.7, 0.24, 0.09); // a cable
      for (let k = 0; k < 6; k++) box(x + 0.45 + k * 0.42, 1.6, 0.2, 0.24);
      break;
    case "wheels": // a bicycle on the wall
      paint(DEEP);
      ring(0.95, 2.1, 0.5, 0.06);
      ring(2.45, 2.1, 0.5, 0.06);
      ctx.lineWidth = 0.06 * scale;
      ctx.beginPath();
      for (const [k, [dx, y]] of ([[0.95, 2.1], [1.35, 2.75], [2.2, 2.75], [1.65, 2.1], [0.95, 2.1]] as const).entries()) ctx[k ? "lineTo" : "moveTo"](at(x + dx), py(y));
      ctx.moveTo(at(x + 1.65), py(2.1));
      ctx.lineTo(at(x + 1.3), py(2.92));
      ctx.moveTo(at(x + 2.45), py(2.1));
      ctx.lineTo(at(x + 2.15), py(3));
      ctx.lineTo(at(x + 2.4), py(3.05));
      ctx.stroke();
      box(x + 1.15, 2.9, 0.32, 0.07);
      break;
    case "plates":
      for (const [row, y] of [1.5, 2.25, 3].entries()) {
        paint(DEEP);
        box(x + 0.3, y - 0.07, 2.8, 0.07);
        for (let k = 0; k < 5; k++) {
          paint(PALER);
          if (dice(i * 5 + k, 26 + row, 3)) { disc(0.6 + k * 0.55, y + 0.24, 0.23); paint(SHADE); disc(0.6 + k * 0.55, y + 0.24, 0.13); }
          else { box(x + 0.47 + k * 0.55, y, 0.24, 0.24); box(x + 0.71 + k * 0.55, y + 0.06, 0.07, 0.12); }
        }
      }
      break;
    case "pans":
      paint(DEEP);
      box(x + 0.3, 3.3, 2.8, 0.07);
      for (let k = 0; k < 5; k++) {
        const radius = 0.17 + dice(i * 5 + k, 29, 3) * 0.04;
        box(x + 0.6 + k * 0.55 - 0.025, 2.75, 0.05, 0.55);
        disc(0.6 + k * 0.55, 2.7 - radius, radius);
      }
      paint(PALE); // tiles
      for (let row = 0; row < 3; row++) for (let k = 0; k < 8; k++) box(x + 0.32 + k * 0.35, 1.18 + row * 0.35, 0.31, 0.31);
      break;
    case "hooks": // coats, hats and an umbrella
      paint(DEEP);
      box(x + 0.4, 3, 2.6, 0.14);
      shape(0.6, 3, 1, 3, 1.18, 1.5, 0.42, 1.5);
      shape(1.5, 3, 1.85, 3, 1.98, 1.8, 1.36, 1.8);
      box(x + 2.55, 1.7, 0.05, 1.3);
      shape(2.45, 2.75, 2.7, 2.75, 2.59, 1.75, 2.56, 1.75);
      box(x + 1.42, 3.2, 0.5, 0.05);
      box(x + 1.52, 3.2, 0.3, 0.2);
      break;
    case "mirror":
      for (const [colour, grow] of [[DEEP, 0.09], ["#93a8e6", 0]] as const) {
        paint(colour);
        ctx.beginPath();
        ctx.ellipse(at(x + 1.7), py(2.5), (0.6 + grow) * scale, (0.85 + grow) * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      paint("#b3c3f3");
      shape(1.35, 2.35, 1.5, 2.2, 2.02, 2.85, 1.88, 3);
      break;
  }
}

/** Wooden boards. A green line shows how far each vacuum drives. */
function drawBoards(ctx: CanvasRenderingContext2D, view: View, level: Level): void {
  const { px, py, left, right, scale, width, pixels } = view;
  if (py(0) >= pixels) return;
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = "#1a2142";
  for (let row = 0; row < 3; row++) {
    ctx.fillRect(0, py(-0.3 - row * 0.3), width, 0.025 * scale);
    for (let i = Math.floor(left / 2.4) - 1; i * 2.4 < right; i++) ctx.fillRect(px(i * 2.4 + row * 1.5 + dice(i, 40 + row, 5) * 0.2), py(-row * 0.3), 0.03 * scale, 0.3 * scale);
  }
  for (const { x, w, to } of level.vacuums ?? []) {
    const end = to + w;
    if (x > right || end < left) continue;
    ctx.fillStyle = "#2f7f68";
    for (let i = Math.max(0, Math.floor((left - x) / 0.8)); x + i * 0.8 < Math.min(end, right); i++) ctx.fillRect(px(x + i * 0.8), py(-0.12), Math.min(0.45, end - x - i * 0.8) * scale, 0.05 * scale);
    ctx.fillRect(px(end - 0.06), py(-0.05), 0.06 * scale, 0.19 * scale);
  }
  ctx.fillStyle = EDGE;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

/** A window down to the floor, full of moon. The neighbour's own cat is already there. */
function drawMoonWindow(ctx: CanvasRenderingContext2D, view: View, x: number, floor: number): void {
  if (x - 5 > view.right) return;
  const { px, py, scale } = view;
  const { box, disc, shape } = pen(ctx, { x: x - 1.5, y: floor, w: 0, h: 0 }, view);
  const [wide, side] = [4, 2.1];
  const arch = (grow: number) => {
    ctx.beginPath();
    ctx.moveTo(px(x - 1.5 - grow), py(floor));
    ctx.lineTo(px(x - 1.5 - grow), py(floor + side));
    ctx.arc(px(x - 1.5 + wide / 2), py(floor + side), (wide / 2 + grow) * scale, Math.PI, 0);
    ctx.lineTo(px(x - 1.5 + wide + grow), py(floor));
    ctx.fill();
  };
  // The end wall of the flat, to beyond the screen.
  ctx.fillStyle = "#4a5c98";
  box(-1.3, 0, 60, 11);
  ctx.fillStyle = DECOR;
  box(-1.3, 0, 0.08, 11);
  box(-1.3, 0, 60, 0.18);
  arch(0.16);
  const light = ctx.createLinearGradient(0, py(floor + side + wide / 2), 0, py(floor));
  light.addColorStop(0, "#8fa6ea");
  light.addColorStop(1, "#edf2ff");
  ctx.fillStyle = light;
  arch(0);
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  disc(wide * 0.5, 2.45, 1.05);
  ctx.fillStyle = "#fbfcff";
  disc(wide * 0.5, 2.45, 0.78);
  ctx.fillStyle = "#a3b5ec"; // roofs
  for (let k = 0; k < 8; k++) box(k * 0.5, 0, 0.5, 0.25 + dice(k, 50, 5) * 0.09);
  ctx.fillStyle = DECOR;
  box(wide - 0.75, 0, 0.05, side + 1.5); // its frame
  box(0.7, 0, 0.05, side + 1.5);
  // The other cat sits and looks this way.
  const cat = 2.4;
  ctx.beginPath();
  ctx.ellipse(px(x - 1.5 + cat), py(floor + 0.15), 0.115 * scale, 0.16 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  disc(cat - 0.035, 0.36, 0.09);
  shape(cat - 0.122, 0.38, cat - 0.108, 0.51, cat - 0.035, 0.43);
  shape(cat + 0.05, 0.38, cat + 0.036, 0.51, cat - 0.035, 0.43);
  box(cat + 0.035, 0, 0.3, 0.05);
}

function drawBehind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, disc, shape } = pen(ctx, o, view);
  ctx.fillStyle = ctx.strokeStyle = DECOR;
  ctx.lineWidth = 0.05 * view.scale;
  /** Legs down to the floor. A vacuum fits between them. */
  const legs = () => { for (const x of [0.04, w - 0.1]) box(x, -o.y, 0.06, o.y + 0.02); };
  switch ((o as HomeThing).look) {
    case "planter": legs(); for (const lean of [-0.16, -0.05, 0.06, 0.17]) shape(w / 2 - 0.04, h, w / 2 + 0.04, h, w / 2 + lean, h + 0.3); break;
    case "radio": legs(); line(w - 0.1, h, w - 0.02, h + 0.32); break;
    case "bottles": legs(); for (let i = 0; i < 3; i++) box(0.09 + i * 0.13, h, 0.06, 0.13); break;
    case "drum": legs(); line(0.1, h + 0.02, 0.42, h + 0.16); break;
    case "scales": legs(); box(w / 2 - 0.03, h, 0.06, 0.08); box(0.06, h + 0.08, w - 0.12, 0.05); break;
    case "toaster": legs(); for (const x of [0.11, 0.28]) box(x, h, 0.12, 0.09); break;
    case "toolbox": legs(); box(0.14, h + 0.08, w - 0.28, 0.04); box(0.14, h, 0.04, 0.1); box(w - 0.18, h, 0.04, 0.1); break;
    case "fan": legs(); break;
    case "amp": case "aquarium": case "speakers": case "records": case "spools": case "china": case "spices": legs(); break;
    case "workshelf": legs(); box(w / 2 - 0.03, -o.y, 0.06, o.y + 0.02); break;
    case "oven": case "coats": for (const x of [0.08, w - 0.18]) box(x, -0.2, 0.1, 0.22); break;
    case "globe": // on its stand, with land on it
      box(w / 2 - 0.12, h, 0.24, 0.04);
      box(w / 2 - 0.02, h, 0.04, 0.1);
      disc(w / 2, h + 0.27, 0.19);
      ctx.fillStyle = "#6a7fc2";
      shape(w / 2 - 0.13, h + 0.35, w / 2 - 0.03, h + 0.41, w / 2 + 0.01, h + 0.32, w / 2 - 0.06, h + 0.18, w / 2 - 0.09, h + 0.27);
      shape(w / 2 + 0.05, h + 0.36, w / 2 + 0.13, h + 0.33, w / 2 + 0.12, h + 0.23, w / 2 + 0.07, h + 0.19);
      break;
    case "parcel": disc(w / 2 - 0.08, h + 0.03, 0.07); disc(w / 2 + 0.08, h + 0.03, 0.07); break;
    case "carpet": box(-0.12, h - 0.02, w + 0.24, 0.06); break;
    case "shelf": // hangs on brackets, on posts down to the floor
      for (const x of [0.12, w - 0.2]) box(x, -o.y, 0.08, o.y);
      box(0.12, -0.1, w - 0.24, 0.06);
      for (const [x, way] of [[0.2, 1], [w - 0.2, -1]] as const) shape(x, -0.05, x + way * 0.45, -0.05, x, -0.5);
      break;
  }
}

function drawThing(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { w, h } = o;
  const { box, line, round, disc, shape } = pen(ctx, o, view);
  const paint = (colour: string) => { ctx.fillStyle = ctx.strokeStyle = colour; };
  /** Boards one above the other, with things from left to right on each. */
  const shelves = (rows: number, every: number, item: (x: number, y: number, i: number, row: number) => void) => {
    const rise = (h - 0.12) / rows;
    for (let row = 0; row < rows; row++) {
      const y = 0.06 + row * rise;
      paint(DIM);
      box(0.05, y, w - 0.1, 0.05);
      const count = Math.floor((w - 0.14) / every);
      for (let i = 0; i < count; i++) { paint(DETAIL); item((w - count * every) / 2 + i * every, y + 0.05, i, row); }
    }
  };
  fillSolid(ctx, o, view);
  switch ((o as HomeThing).look) {
    case "pouf": // a cushion with buttons, on a low box
      round(0.03, h * 0.42, w - 0.06, h * 0.52, 0.09);
      paint(SOLID);
      for (const x of [0.2, 0.5, 0.8]) disc(w * x, h * 0.68, 0.028);
      paint(DETAIL);
      box(0.05, 0.05, w - 0.1, 0.07);
      break;
    case "books":
      for (const [k, [x, wide]] of ([[0.03, 0.6], [0.09, 0.56], [0.05, 0.5], [0.12, 0.52]] as const).entries()) {
        paint(k % 2 ? SOFT : DETAIL);
        box(x, 0.02 + k * 0.1, wide, 0.08);
        paint(SOLID);
        box(x + 0.07, 0.02 + k * 0.1, 0.04, 0.08);
      }
      break;
    case "globe": box(0, h - 0.12, w, 0.05); for (const x of [0.06, w - 0.14]) box(x, 0, 0.08, h - 0.12); box(0.06, 0.12, w - 0.12, 0.05); break;
    case "parcel": box(w / 2 - 0.05, 0, 0.1, h); box(0, h * 0.45, w, 0.08); break;
    case "shoes": line(0, h / 2, w, h / 2); for (const y of [0.04, h / 2 + 0.03]) for (const x of [0.06, 0.37]) { round(x, y, 0.26, 0.06, 0.02); box(x, y, 0.12, 0.12); } break;
    case "planter": box(0, h - 0.1, w, 0.05); for (let y = 0.07; y < h - 0.14; y += 0.09) box(0.06, y, w - 0.12, 0.05); break;
    case "amp": box(0.05, h - 0.12, w - 0.1, 0.06); paint(SOFT); for (const x of [0.1, 0.2, 0.3]) box(x, h - 0.105, 0.03, 0.03); paint(DETAIL); disc(w / 2, 0.16, 0.13); paint(SOLID); disc(w / 2, 0.16, 0.06); break;
    case "drum": box(0, 0.03, w, 0.05); box(0, h - 0.11, w, 0.05); for (let i = 0; i < 3; i++) { const x = 0.04 + i * 0.14; line(x, 0.08, x + 0.07, h - 0.11); line(x + 0.07, h - 0.11, x + 0.14, 0.08); } break;
    case "toolbox": box(0, h * 0.55, w, 0.05); paint(SOFT); box(w / 2 - 0.06, h * 0.55 - 0.05, 0.12, 0.1); paint(DETAIL); box(0.06, 0.06, w - 0.12, 0.1); break;
    case "fan": // three blades behind a round guard
      disc(w / 2, h / 2, 0.2);
      paint(SOLID);
      disc(w / 2, h / 2, 0.17);
      paint(SOFT);
      for (const turn of [0.5, 2.6, 4.7]) shape(w / 2, h / 2, w / 2 + 0.16 * Math.cos(turn), h / 2 + 0.16 * Math.sin(turn), w / 2 + 0.16 * Math.cos(turn + 0.9), h / 2 + 0.16 * Math.sin(turn + 0.9));
      paint("#8fa3e0");
      disc(w / 2, h / 2, 0.04);
      break;
    case "radio": for (let y = 0.07; y < 0.3; y += 0.06) box(0.05, y, 0.22, 0.03); disc(w - 0.12, 0.14, 0.07); paint("#8fa3e0"); box(0.06, h - 0.12, w - 0.12, 0.05); break;
    case "toaster": round(0.05, 0.07, w - 0.1, h - 0.16, 0.08); paint(SOFT); box(w - 0.12, 0.12, 0.05, 0.14); paint(SOLID); box(0.12, 0.16, 0.18, 0.04); break;
    case "bottles": for (let i = 1; i < 3; i++) box((w * i) / 3 - 0.02, 0.04, 0.04, h - 0.1); box(0, 0.16, w, 0.09); break;
    case "scales": disc(w / 2, h / 2, 0.16); paint(SOLID); disc(w / 2, h / 2, 0.12); paint("#8fa3e0"); line(w / 2, h / 2, w / 2 + 0.06, h / 2 + 0.07); break;
    case "aquarium": // a lit tank in a tall cupboard
      box(0.06, 0.08, w / 2 - 0.09, 0.7);
      box(w / 2 + 0.03, 0.08, w / 2 - 0.09, 0.7);
      paint("#33548a");
      box(0.06, 0.92, w - 0.12, 0.8);
      paint("#4a76ad");
      box(0.06, 1.64, w - 0.12, 0.06);
      for (const [x, tall] of [[0.18, 0.35], [0.28, 0.5], [0.95, 0.42]] as const) box(x, 0.92, 0.04, tall);
      paint("#8fb8e6");
      for (const [x, y] of [[0.52, 1.42], [0.76, 1.2]] as const) { round(x, y, 0.16, 0.08, 0.04); shape(x + 0.14, y + 0.04, x + 0.22, y + 0.09, x + 0.22, y - 0.01); }
      paint(DETAIL);
      box(0.06, 1.85, w - 0.12, 0.45);
      break;
    case "speakers":
      for (const y of [0.05, 1.22]) {
        paint(DIM);
        box(0.06, y, w - 0.12, 1.08);
        paint(DETAIL);
        disc(w / 2, y + 0.38, 0.32);
        disc(w / 2, y + 0.87, 0.14);
        paint(SOLID);
        disc(w / 2, y + 0.38, 0.22);
        paint(SOFT);
        disc(w / 2, y + 0.38, 0.09);
        disc(w / 2, y + 0.87, 0.05);
      }
      break;
    case "records": shelves(4, 0.085, (x, y, i, row) => { if (!dice(i, 60 + row, 8)) return; paint(dice(i, 64 + row, 4) ? DETAIL : SOFT); box(x + 0.01, y, 0.06, 0.42); }); break;
    case "workshelf": // boxes and tins
      shelves(4, 0.47, (x, y, i, row) => {
        if (dice(i, 70 + row, 3)) { box(x + 0.03, y, 0.4, 0.34); paint(SOLID); box(x + 0.15, y + 0.12, 0.16, 0.08); }
        else for (const dx of [0.04, 0.25]) { paint(DETAIL); box(x + dx, y, 0.17, 0.24); paint(SOFT); box(x + dx, y + 0.07, 0.17, 0.08); }
      });
      break;
    case "spools": // small drawers
      for (let row = 0; row < 7; row++) for (let i = 0; i < 3; i++) {
        paint(DETAIL);
        box(0.06 + i * 0.37, 0.07 + row * 0.33, 0.33, 0.28);
        paint(SOFT);
        box(0.18 + i * 0.37, 0.18 + row * 0.33, 0.09, 0.05);
      }
      break;
    case "china":
      box(0.06, 0.06, w / 2 - 0.09, 0.7);
      box(w / 2 + 0.03, 0.06, w / 2 - 0.09, 0.7);
      for (const y of [0.84, 1.34, 1.84]) {
        paint(DIM);
        box(0.05, y, w - 0.1, 0.05);
        for (let i = 0; i < 3; i++) { paint(SOFT); disc(0.24 + i * 0.36, y + 0.21, 0.155); paint(SOLID); disc(0.24 + i * 0.36, y + 0.21, 0.085); }
      }
      break;
    case "spices": shelves(6, 0.2, (x, y, i, row) => { box(x + 0.03, y, 0.14, 0.2); paint((i + row) % 3 ? DIM : SOFT); box(x + 0.03, y + 0.06, 0.14, 0.07); paint(SOFT); box(x + 0.05, y + 0.2, 0.1, 0.03); }); break;
    case "oven":
      box(0, h - 0.24, w, 0.04);
      for (let i = 0; i < 4; i++) disc(0.32 + i * 0.32, h - 0.12, 0.05);
      for (const [y, tall] of [[0.1, 0.55], [0.78, 0.62]] as const) {
        paint(DETAIL);
        box(0.12, y, w - 0.24, tall);
        paint(y > 0.5 ? "#b99a63" : SOLID);
        box(0.28, y + 0.1, w - 0.56, tall - 0.28);
        paint(SOFT);
        box(0.3, y + tall - 0.11, w - 0.6, 0.05);
      }
      break;
    case "coats": // a wardrobe
      for (const x of [0.07, w / 2 + 0.03]) { paint(DETAIL); box(x, 0.3, w / 2 - 0.1, h - 0.4); paint(SOLID); box(x + 0.08, 0.38, w / 2 - 0.26, 0.5); box(x + 0.08, 0.98, w / 2 - 0.26, 0.58); }
      paint(DETAIL);
      box(0.07, 0.06, w - 0.14, 0.18);
      paint(EDGE);
      for (const x of [w / 2 - 0.08, w / 2 + 0.05]) box(x, 0.86, 0.03, 0.14);
      break;
    case "trunks": // one large and two smaller ones, for travelling
      for (const [x, y, wide, tall] of [[0, 0, w, 0.95], [0, 0.95, w * 0.56, 0.95], [w * 0.56, 0.95, w * 0.44, 0.95]] as const) {
        paint(DIM);
        box(x + 0.05, y + 0.04, wide - 0.1, tall - 0.1);
        paint(DETAIL);
        box(x, y + tall * 0.62, wide, 0.05);
        for (const at of [0.2, 0.74]) box(x + wide * at, y + 0.02, 0.1, tall - 0.06);
        paint(SOFT);
        box(x + wide / 2 - 0.07, y + tall * 0.62 - 0.08, 0.14, 0.16);
      }
      break;
    case "counter": // with a sink and a dishwasher
      box(0, h - 0.13, w, 0.05);
      for (let i = 0; i < 4; i++) {
        if (i === 2) { paint(DIM); box(0.06 + i, 0.08, 0.88, h - 0.26); paint(DETAIL); disc(i + 0.5, 0.33, 0.21); paint(SOLID); disc(i + 0.5, 0.33, 0.14); continue; }
        paint(DETAIL);
        box(0.06 + i, 0.08, 0.88, h - 0.26);
        paint(SOFT);
        box(0.35 + i, h - 0.27, 0.3, 0.04);
      }
      break;
    case "carpet": // hung over a pole
      paint(FOLD);
      for (const y of [0.1, h - 0.2]) box(0.05, y, w - 0.1, 0.06);
      for (const x of [0.05, w - 0.1]) box(x, 0.1, 0.05, h - 0.3);
      for (const y of [0.5, 0.9, 1.3]) shape(w / 2, y - 0.17, w / 2 + 0.19, y, w / 2, y + 0.17, w / 2 - 0.19, y);
      break;
  }
  lightSolid(ctx, o, view);
}

/** The flat next door, full of things and robot vacuums. */
export const nextDoor = (level: Level): Scenery => ({
  background: drawBackWall,
  goal: drawMoonWindow,
  floor: (ctx, view) => drawBoards(ctx, view, level),
  behind: drawBehind,
  solid: drawThing,
});
