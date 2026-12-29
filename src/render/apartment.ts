import type { Furniture } from "../levels/apartment";
import type { Solid } from "../game/types";

/** Turns metres into pixels for one frame. */
export interface View {
  px: (x: number) => number;
  py: (y: number) => number;
  left: number;
  right: number;
  scale: number;
  width: number;
  pixels: number;
}
export interface Room { name: string; from: number }

// Near-black with a moonlit edge is solid. Mid-blue is decoration that the cat passes through.
const SOLID = "#131830";
const DETAIL = "#2b3560";
const EDGE = "#a9bbf2";
const DECOR = "#35437a";
/** Purple fabric is what the cat can cling to. */
const FABRIC = "#56305f";
const FOLD = "#7d4c86";
const FLOOR = "#0e1226";

const WALLS: Record<string, string> = {
  "living room": "#5a6cab", hallway: "#6466a6", bedroom: "#5d69b0", kitchen: "#5476a4", study: "#6070a8",
};
/** The back wall moves slower than the furniture, and the city outside hardly moves. */
const WALL_SPEED = 0.7;
const CITY_SPEED = 0.08;
const WINDOW_EVERY = 6.5;
/** Higher up, the wall and its windows come again. */
const STOREY = 6;

export function drawBackground(ctx: CanvasRenderingContext2D, view: View, rooms: readonly Room[]): void {
  drawCity(ctx, view);
  rooms.forEach((room, i) => {
    const to = rooms[i + 1]?.from ?? Infinity;
    if (room.from > view.right || to < view.left) return;
    ctx.save();
    ctx.beginPath();
    const start = i === 0 ? 0 : Math.max(0, view.px(room.from));
    ctx.rect(start, 0, Math.min(view.width, view.px(Math.min(to, view.right + 1))) - start, view.pixels);
    ctx.clip();
    const top = Math.floor(view.py(0) / view.scale / STOREY);
    const bottom = Math.max(0, Math.floor((view.py(0) - view.pixels) / view.scale / STOREY));
    for (let i = top; i >= bottom; i--) {
      const py = (y: number) => view.py(y + i * STOREY);
      const from = Math.max(0, Math.round(py(STOREY)));
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, from, view.width, (i === bottom ? view.pixels : Math.min(view.pixels, Math.round(py(0)))) - from);
      ctx.clip();
      drawWall(ctx, { ...view, py }, room);
      ctx.restore();
    }
    ctx.restore();
  });
}

function drawCity(ctx: CanvasRenderingContext2D, { left, scale, width, pixels, py }: View): void {
  const sky = ctx.createLinearGradient(0, 0, 0, pixels);
  sky.addColorStop(0, "#5f78cc");
  sky.addColorStop(0.8, "#b4c6f8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, pixels);
  const shift = left * CITY_SPEED;
  ctx.fillStyle = "#fbfcff";
  const star = Math.max(1, 0.03 * scale);
  for (let i = Math.floor(shift / 0.7); i < (shift + width / scale) / 0.7; i++) {
    ctx.fillRect((i * 0.7 - shift) * scale, py(2.6 + ((i * 6151) % 17) / 12), star, star);
  }
  const [moonX, moonY] = [width * 0.72 - shift * 0.2 * scale, py(3.4)];
  for (const [radius, alpha] of [[0.75, 0.25], [0.42, 1]] as const) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(moonX, moonY, radius * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rooftops, from a fixed pattern so that they never flicker.
  ctx.fillStyle = "#7288cc";
  const first = Math.floor(shift / 0.9);
  for (let i = first; i < first + width / scale / 0.9 + 2; i++) {
    const tall = 1.5 + ((i * 7919) % 13) / 13;
    ctx.fillRect((i * 0.9 - shift) * scale, py(tall), 0.92 * scale, py(0) - py(tall));
  }
}

/** The back wall is drawn around its windows, so the city shows through without clipping. */
function drawWall(ctx: CanvasRenderingContext2D, view: View, room: Room): void {
  const { scale, left, width, pixels } = view;
  // Whole pixels, or thin seams show between the pieces of wall.
  const py = (y: number) => Math.round(view.py(y));
  const kitchen = room.name === "kitchen";
  const [low, high] = kitchen ? [1.7, 3.5] : [1.2, 4];
  const wide = kitchen ? 2 : 2.6;
  const wall = WALLS[room.name] ?? "#5a6cab";
  const at = (u: number) => Math.round((u - (left - room.from) * WALL_SPEED) * scale);
  const first = Math.floor(((left - room.from) * WALL_SPEED) / WINDOW_EVERY) - 1;

  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, py(high));
  ctx.fillRect(0, py(low), width, pixels - py(low));
  for (let i = first; at(i * WINDOW_EVERY) < width; i++) {
    const x = at(i * WINDOW_EVERY + 2);
    const end = at((i + 1) * WINDOW_EVERY + 2);
    ctx.fillStyle = wall;
    const edge = Math.floor(x + wide * scale);
    ctx.fillRect(edge, py(high), end - edge, py(low) - py(high));

    // Frame, cross and sill.
    ctx.strokeStyle = DECOR;
    ctx.lineWidth = 0.09 * scale;
    ctx.strokeRect(x, py(high), wide * scale, (high - low) * scale);
    ctx.lineWidth = 0.05 * scale;
    ctx.beginPath();
    ctx.moveTo(x + (wide / 2) * scale, py(high));
    ctx.lineTo(x + (wide / 2) * scale, py(low));
    ctx.moveTo(x, py(low + (high - low) * 0.6));
    ctx.lineTo(x + wide * scale, py(low + (high - low) * 0.6));
    ctx.stroke();
    ctx.fillStyle = DECOR;
    ctx.fillRect(x - 0.12 * scale, py(low), (wide + 0.24) * scale, 0.1 * scale);

    // Moonlight falling from the window onto the wall below.
    ctx.fillStyle = "rgba(214, 226, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(x, py(low));
    ctx.lineTo(x + wide * scale, py(low));
    ctx.lineTo(x + (wide - 0.7) * scale, py(0));
    ctx.lineTo(x - 0.7 * scale, py(0));
    ctx.fill();

    drawWallThing(ctx, room.name, i, at(i * WINDOW_EVERY + 5.4), view);
  }
}

/** One thing between two windows, so that each room feels different. */
function drawWallThing(ctx: CanvasRenderingContext2D, room: string, i: number, x: number, { py, scale }: View): void {
  ctx.strokeStyle = ctx.fillStyle = DECOR;
  ctx.lineWidth = 0.05 * scale;
  if (room === "kitchen") {
    ctx.globalAlpha = 0.5; // faint, or they swallow the plants on the shelves
    for (let k = 0; k < 3; k++) { // hanging pans
      ctx.beginPath();
      ctx.arc(x + k * 0.42 * scale, py(2.5), (0.13 + 0.03 * k) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + (k * 0.42 - 0.02) * scale, py(3), 0.04 * scale, 0.45 * scale);
    }
    ctx.globalAlpha = 1;
  } else if (room === "hallway" || i % 2) {
    const tall = i % 3 ? 0.9 : 0.6;
    ctx.strokeRect(x, py(2.9), 0.75 * scale, tall * scale); // a picture
    ctx.fillRect(x + 0.15 * scale, py(2.9 - tall * 0.55), 0.45 * scale, tall * 0.3 * scale);
  } else {
    ctx.beginPath(); // a clock that says 3
    ctx.arc(x + 0.35 * scale, py(2.6), 0.34 * scale, 0, Math.PI * 2);
    ctx.moveTo(x + 0.35 * scale, py(2.86));
    ctx.lineTo(x + 0.35 * scale, py(2.6));
    ctx.lineTo(x + 0.53 * scale, py(2.6));
    ctx.stroke();
  }
}

export function drawFloor(ctx: CanvasRenderingContext2D, { py, width, pixels, scale }: View): void {
  ctx.fillStyle = FLOOR;
  ctx.fillRect(0, py(0), width, pixels - py(0));
  ctx.fillStyle = EDGE;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, py(0), width, Math.max(1, 0.02 * scale));
  ctx.globalAlpha = 1;
}

/** The open balcony doors at the end of the level, where the cat sits down in the moonlight. */
export function drawGoal(ctx: CanvasRenderingContext2D, { px, py: up, left, right, scale }: View, x: number, floor = 0): void {
  const py = (y: number) => up(floor + y);
  const [from, wide, tall] = [x - 1.6, 4, 4.2];
  if (from - 0.6 > right || from + wide + 0.6 < left) return;
  const box = (bx: number, y: number, w: number, h: number) => ctx.fillRect(px(bx), py(y + h), w * scale, h * scale);
  const light = ctx.createLinearGradient(0, py(tall), 0, py(0));
  light.addColorStop(0, "#b4c6f8");
  light.addColorStop(1, "#f4f7ff");
  ctx.fillStyle = light;
  box(from, 0, wide, tall);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(px(from + wide * 0.62), py(3.1), 0.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DECOR;
  for (let i = 0; i <= 14; i++) box(from + (i * wide) / 14 - 0.015, 0, 0.03, 0.9); // the balcony rail
  box(from, 0.88, wide, 0.06);
  box(from - 0.6, 0, 0.6, tall); // curtains, drawn aside
  box(from + wide, 0, 0.6, tall);
  box(from - 0.8, tall, wide + 1.6, 0.12);
}

/** Decoration that belongs to a solid and stands behind the cat. */
export function drawBehind(ctx: CanvasRenderingContext2D, o: Furniture, { px, py, scale }: View): void {
  const box = (x: number, y: number, w: number, h: number) => ctx.fillRect(px(o.x + x), py(y + h), w * scale, h * scale);
  const round = (x: number, y: number, w: number, h: number, radius: number) => {
    ctx.beginPath();
    ctx.roundRect(px(o.x + x), py(y + h), w * scale, h * scale, radius * scale);
    ctx.fill();
  };
  ctx.fillStyle = DECOR;
  switch (o.look) {
    case "sofa": case "armchair": {
      const seats = Math.max(1, Math.round((o.w - 0.6) / 1.1));
      const wide = (o.w - 0.5) / seats;
      for (let i = 0; i < seats; i++) round(0.25 + i * wide + 0.02, o.h - 0.1, wide - 0.04, 0.62, 0.16);
      break;
    }
    case "bed": box(o.w - 0.12, 0, 0.12, 1.15); round(o.w - 1.05, o.h - 0.06, 0.8, 0.22, 0.1); break;
    case "chair": box(o.w - 0.1, o.h, 0.08, 0.5); break;
    case "tv": box(0.4, o.h + 0.12, o.w - 0.8, 1.15); box(o.w / 2 - 0.15, o.h, 0.3, 0.15); break;
    case "table": box(0.15, 0, 0.1, o.y); box(o.w - 0.25, 0, 0.1, o.y); break;
    case "cabinet": case "wardrobe": box(0.05, 0, 0.1, o.y); box(o.w - 0.15, 0, 0.1, o.y); break;
    case "shelf": box(0.4, o.y - 0.25, 0.06, 0.25); box(o.w - 0.46, o.y - 0.25, 0.06, 0.25); break;
    case "curtain": box(-0.4, o.h + 0.1, o.w + 0.8, 0.06); break;
    case "coats": box(-0.2, o.y + o.h, o.w + 0.4, 0.06); break;
    case "nightstand": box(0.31, o.h, 0.06, 0.25); box(0.17, o.h + 0.25, 0.34, 0.24); break;
  }
}

/** Its green lights tell it from everything else, as purple does for things to climb. Drives to the right. */
export function drawVacuum(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { px, py, scale } = view;
  ctx.fillStyle = SOLID;
  ctx.fillRect(px(o.x), py(o.y + o.h), o.w * scale, o.h * scale);
  ctx.fillStyle = "#5ff2b0";
  ctx.fillRect(px(o.x), py(o.y + o.h), o.w * scale, 0.04 * scale);
  ctx.fillRect(px(o.x + o.w - 0.12), py(o.y + 0.13), 0.12 * scale, 0.06 * scale);
}

/** A solid, filling exactly its collision box. */
export function drawSolid(ctx: CanvasRenderingContext2D, o: Solid | Furniture, { px, py, scale }: View): void {
  const { w, h } = o;
  // Metres from the solid's bottom-left corner.
  const box = (x: number, y: number, bw: number, bh: number) =>
    ctx.fillRect(px(o.x + x), py(o.y + y + bh), bw * scale, bh * scale);
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(px(o.x + x1), py(o.y + y1));
    ctx.lineTo(px(o.x + x2), py(o.y + y2));
    ctx.stroke();
  };
  const round = (x: number, y: number, bw: number, bh: number, radius: number) => {
    ctx.beginPath();
    ctx.roundRect(px(o.x + x), py(o.y + y + bh), bw * scale, bh * scale, radius * scale);
    ctx.fill();
  };
  const knob = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(px(o.x + x), py(o.y + y), 0.035 * scale, 0, Math.PI * 2);
    ctx.fill();
  };
  const doors = (count: number, knobAt: number) => {
    for (let i = 1; i < count; i++) line((w * i) / count, 0.06, (w * i) / count, h - 0.06);
    for (let i = 0; i < count; i++) knob((w * (i + (i % 2 ? 0.12 : 0.88))) / count, knobAt);
  };
  const drawers = (count: number) => {
    for (let i = 1; i < count; i++) line(0.06, (h * i) / count, w - 0.06, (h * i) / count);
    for (let i = 0; i < count; i++) knob(w / 2, (h * (i + 0.5)) / count);
  };

  if ("look" in o && o.look === "plant") {
    ctx.fillStyle = SOLID;
    box(w * 0.22, 0, w * 0.56, 0.15);
    box(w * 0.14, 0.12, w * 0.72, 0.05);
    for (const [x, y, lean] of [[0.09, 0.25, -0.9], [0.2, 0.26, 0], [0.31, 0.25, 0.9]] as const) {
      ctx.beginPath();
      ctx.ellipse(px(o.x + x), py(o.y + y), 0.05 * scale, 0.11 * scale, lean, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = EDGE;
    box(w * 0.14, 0.155, w * 0.72, 0.02);
    return;
  }

  ctx.fillStyle = o.clingable ? FABRIC : SOLID;
  box(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = o.clingable ? FOLD : DETAIL;
  ctx.lineWidth = Math.max(1, 0.03 * scale);

  switch ("look" in o ? o.look : undefined) {
    case "stool": box(0, h - 0.14, w, 0.04); line(0.12, 0, 0.12, h - 0.14); line(w - 0.12, 0, w - 0.12, h - 0.14); break;
    case "chair": box(0, h - 0.14, w, 0.04); line(0.1, 0, 0.1, h - 0.14); line(w - 0.1, 0, w - 0.1, h - 0.14); line(0.1, 0.15, w - 0.1, 0.15); break;
    case "sofa": case "armchair": {
      const seats = Math.max(1, Math.round((w - 0.6) / 1.1));
      const wide = (w - 0.6) / seats;
      for (let i = 0; i < seats; i++) round(0.3 + i * wide + 0.03, h * 0.42, wide - 0.06, h * 0.42, 0.09);
      line(0.27, 0.08, 0.27, h - 0.05);
      line(w - 0.27, 0.08, w - 0.27, h - 0.05);
      break;
    }
    case "bed": line(0, h * 0.45, w, h * 0.45); box(w - 1.1, h - 0.2, 0.85, 0.14); for (let x = 0.5; x < w - 1.3; x += 0.7) line(x, h * 0.45, x + 0.2, h - 0.05); break;
    case "cabinet": case "wardrobe": doors(2, 0.9); line(0, 2.4, w, 2.4); break;
    case "cupboard": doors(Math.round(w), 0.2); break;
    case "dresser": line(w / 2, 0, w / 2, h); for (const x of [w / 4, (3 * w) / 4]) for (const y of [0.2, 0.5, 0.8]) knob(x, h * y); line(0, h * 0.35, w, h * 0.35); line(0, h * 0.65, w, h * 0.65); break;
    case "nightstand": drawers(2); break;
    case "drawers": drawers(2); break;
    case "tv": doors(3, h * 0.6); break;
    case "basket": for (let y = 0.1; y < h; y += 0.1) line(0.04, y, w - 0.04, y); line(w / 3, 0, w / 3, h); line((2 * w) / 3, 0, (2 * w) / 3, h); break;
    case "bench": line(0, h - 0.13, w, h - 0.13); line(w / 3, h - 0.13, w / 3, h); line((2 * w) / 3, h - 0.13, (2 * w) / 3, h); break;
    case "boxes": line(0, h / 2, w, h / 2); for (let i = 1; i < 3; i++) line((w * i) / 3, 0, (w * i) / 3, h); for (let i = 0; i < 3; i++) { box((w * (i + 0.5)) / 3 - 0.06, h - 0.2, 0.12, 0.2); box((w * (i + 0.5)) / 3 - 0.06, h / 2 - 0.2, 0.12, 0.2); } break;
    case "crate": line(0, 0, w, h); line(0, h, w, 0); ctx.strokeRect(px(o.x) + 1, py(o.y + h) + 1, w * scale - 2, h * scale - 2); break;
    case "counter": line(0, h - 0.1, w, h - 0.1); for (let x = 1; x < w; x++) line(x, 0.08, x, h - 0.1); for (let x = 0.5; x < w; x++) box(x - 0.15, h - 0.24, 0.3, 0.04); break;
    case "stove": ctx.strokeRect(px(o.x + 0.3), py(o.y + h - 0.25), (w - 0.6) * scale, (h - 0.4) * scale); for (let x = 0.4; x < w - 0.2; x += 0.35) knob(x, h - 0.12); break;
    case "fridge": line(0, h * 0.62, w, h * 0.62); box(0.12, h * 0.66, 0.05, 0.4); box(0.12, h * 0.3, 0.05, 0.55); break;
    case "wall": box(0, 0, w, 0.06); box(0.05, 0.06, w - 0.1, 0.3); break;
    case "curtain": for (let x = 0.1; x < w; x += 0.1) line(x, 0.05, x, h); break;
    case "coats": for (let i = 1; i < 3; i++) line((w * i) / 3, 0.1, (w * i) / 3, h); for (let i = 0; i < 3; i++) line((w * (i + 0.5)) / 3, h - 0.15, (w * (i + 0.8)) / 3, h - 0.7); break;
  }

  // Moonlight on the top and on the side the cat runs into.
  ctx.fillStyle = o.clingable ? "#d9a8e2" : EDGE;
  box(0, h - 0.03, w, 0.03);
  ctx.globalAlpha = 0.6;
  box(0, 0, 0.025, h);
  if (o.y > 0) box(0, 0, w, 0.025);
  ctx.globalAlpha = 1;
}
