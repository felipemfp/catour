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

/** How the place of a level looks. The scene calls these from the back to the front. */
export interface Scenery {
  /** The camera rises once the cat is higher than this, in metres. Lower shows more of what is above. */
  headroom?: number;
  background(ctx: CanvasRenderingContext2D, view: View): void;
  /** Where the cat sits down at the end: at `x`, on a floor this high. */
  goal(ctx: CanvasRenderingContext2D, view: View, x: number, floor: number): void;
  floor(ctx: CanvasRenderingContext2D, view: View): void;
  /** Decoration that belongs to a solid and stands behind the cat. */
  behind(ctx: CanvasRenderingContext2D, o: Solid, view: View): void;
  /** A solid, filling exactly its collision box. */
  solid(ctx: CanvasRenderingContext2D, o: Solid, view: View): void;
}

// The same in every level. Near-black with a moonlit edge is solid. Mid-blue is decoration that the cat passes through.
export const SOLID = "#131830";
export const DETAIL = "#2b3560";
export const EDGE = "#a9bbf2";
export const DECOR = "#35437a";
/** Purple fabric is what the cat can cling to. */
export const FABRIC = "#56305f";
export const FOLD = "#7d4c86";
export const FLOOR = "#0e1226";
/** Somebody is still awake. */
export const LAMP = "#f3dfa6";

/** Always the same number from 0 to n - 1 for the same place, so that nothing flickers. */
export const dice = (i: number, salt: number, n: number) => (Math.imul(i * 31 + salt * 1013 + 7, 0x9e3779b1) >>> 16) % n;

export type Box = (x: number, y: number, w: number, h: number) => void;

/** Draws in metres from a solid's bottom-left corner. */
export function pen(ctx: CanvasRenderingContext2D, o: Solid, { px, py, scale }: View) {
  return {
    box: (x: number, y: number, w: number, h: number) => ctx.fillRect(px(o.x + x), py(o.y + y + h), w * scale, h * scale),
    line: (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath();
      ctx.moveTo(px(o.x + x1), py(o.y + y1));
      ctx.lineTo(px(o.x + x2), py(o.y + y2));
      ctx.stroke();
    },
    round: (x: number, y: number, w: number, h: number, radius: number) => {
      ctx.beginPath();
      ctx.roundRect(px(o.x + x), py(o.y + y + h), w * scale, h * scale, radius * scale);
      ctx.fill();
    },
    disc: (x: number, y: number, radius: number) => {
      ctx.beginPath();
      ctx.arc(px(o.x + x), py(o.y + y), radius * scale, 0, Math.PI * 2);
      ctx.fill();
    },
    /** Corners as x, y, x, y, ... */
    shape: (...corners: number[]) => {
      ctx.beginPath();
      for (let i = 0; i < corners.length; i += 2) ctx.lineTo(px(o.x + corners[i]!), py(o.y + corners[i + 1]!));
      ctx.fill();
    },
  };
}

/** The dark body of a solid, and the colour for the lines on it. */
export function fillSolid(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  ctx.fillStyle = o.clingable ? FABRIC : SOLID;
  pen(ctx, o, view).box(0, 0, o.w, o.h);
  ctx.fillStyle = ctx.strokeStyle = o.clingable ? FOLD : DETAIL;
  ctx.lineWidth = Math.max(1, 0.03 * view.scale);
}

/** Moonlight on the top and on the side the cat runs into. */
export function lightSolid(ctx: CanvasRenderingContext2D, o: Solid, view: View): void {
  const { box } = pen(ctx, o, view);
  ctx.fillStyle = o.clingable ? "#d9a8e2" : EDGE;
  box(0, o.h - 0.03, o.w, 0.03);
  ctx.globalAlpha = 0.6;
  box(0, 0, 0.025, o.h);
  if (o.y > 0) box(0, 0, o.w, 0.025);
  ctx.globalAlpha = 1;
}
