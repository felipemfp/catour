import type { Point } from "../game/types";
import type { Leg, Skeleton } from "./rig";

const NEAR = "#0b0d14";
/** The legs on the far side are a little lighter, so that crossing legs stay readable. */
const FAR = "#232838";
const EYE = "#ffd65a";
/** Radius of a paw. Joints are paw centres, so the cat is drawn this much higher. */
const PAW = 0.015;

export interface Blob extends Point { r: number }

/** Draws the cat with `x`, `y` (canvas pixels) at the bottom middle of its collision box. */
export function drawCat(
  ctx: CanvasRenderingContext2D, cat: Skeleton, tail: Point[], earsBack: number,
  x: number, y: number, scale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, -scale);
  ctx.translate(0, PAW);
  const [hindNear, hindFar, frontNear, frontFar] = cat.legs as [Leg, Leg, Leg, Leg];
  ctx.fillStyle = FAR;
  hindLeg(ctx, hindFar);
  frontLeg(ctx, frontFar);
  ctx.fillStyle = NEAR;
  chain(ctx, curve(tail.map((p, i) => ({ ...p, r: 0.017 - 0.006 * (i / (tail.length - 1)) }))));
  body(ctx, cat);
  hindLeg(ctx, hindNear);
  frontLeg(ctx, frontNear);
  head(ctx, cat, earsBack);
  ctx.restore();
}

function body(ctx: CanvasRenderingContext2D, { hip, mid, chest, head }: Skeleton): void {
  const back = towards(hip, mid, -0.03);
  chain(ctx, curve([
    { ...back, r: 0.045 }, { ...hip, r: 0.06 }, { ...mid, r: 0.05 }, { ...chest, r: 0.064 },
    { ...towards(chest, head, 0.055), r: 0.05 }, { ...head, r: 0.042 },
  ]));
}

function hindLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  chain(ctx, [{ ...root, r: 0.052 }, { ...knee, r: 0.028 }, { ...ankle, r: 0.014 }, { ...toe, r: 0.012 }]);
  chain(ctx, [{ ...toe, r: PAW }, { ...tip, r: 0.013 }]);
}

function frontLeg(ctx: CanvasRenderingContext2D, { root, knee, ankle, toe, tip }: Leg): void {
  chain(ctx, [{ ...root, r: 0.036 }, { ...knee, r: 0.022 }, { ...ankle, r: 0.013 }, { ...toe, r: 0.012 }]);
  chain(ctx, [{ ...toe, r: PAW }, { ...tip, r: 0.013 }]);
}

function head(ctx: CanvasRenderingContext2D, cat: Skeleton, earsBack: number): void {
  ctx.save();
  ctx.translate(cat.head.x, cat.head.y);
  ctx.rotate(cat.headAngle);
  dot(ctx, { x: 0, y: 0 }, 0.05);
  chain(ctx, [{ x: 0.016, y: -0.006, r: 0.043 }, { x: 0.042, y: -0.018, r: 0.026 }]);
  ear(ctx, -0.028, 0.034, 0.1 + earsBack * 0.9);
  ear(ctx, 0.014, 0.04, -0.1 + earsBack * 0.8);
  ctx.fillStyle = EYE;
  ctx.beginPath();
  ctx.ellipse(0.03, 0.008, 0.0085, 0.0065, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ear(ctx: CanvasRenderingContext2D, x: number, y: number, lean: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.beginPath();
  ctx.moveTo(-0.021, -0.012);
  ctx.quadraticCurveTo(-0.014, 0.03, 0.002, 0.05);
  ctx.quadraticCurveTo(0.016, 0.028, 0.021, -0.012);
  ctx.fill();
  ctx.restore();
}

/** Fills a line of circles and everything between neighbours, giving one smooth limb. */
function chain(ctx: CanvasRenderingContext2D, blobs: Blob[]): void {
  for (let i = 0; i < blobs.length; i++) {
    const a = blobs[i]!;
    dot(ctx, a, a.r);
    const b = blobs[i + 1];
    if (!b) continue;
    const gap = Math.hypot(b.x - a.x, b.y - a.y);
    if (gap <= Math.abs(a.r - b.r)) continue;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const spread = Math.acos((a.r - b.r) / gap);
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.r, angle + spread, angle - spread);
    ctx.arc(b.x, b.y, b.r, angle - spread, angle + spread);
    ctx.fill();
  }
}

/** A smooth curve through the given circles, with this many steps from one to the next. */
export function curve(blobs: Blob[], steps = 5): Blob[] {
  const out: Blob[] = [];
  const at = (i: number) => blobs[Math.min(blobs.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < blobs.length - 1; i++) {
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (key: "x" | "y" | "r") => {
        const [p0, p1, p2, p3] = [at(i - 1)[key], at(i)[key], at(i + 1)[key], at(i + 2)[key]];
        return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
          + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
      };
      out.push({ x: mix("x"), y: mix("y"), r: mix("r") });
    }
  }
  out.push(at(blobs.length - 1));
  return out;
}

function dot(ctx: CanvasRenderingContext2D, p: Point, r: number): void {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function towards(from: Point, to: Point, by: number): Point {
  const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: from.x + ((to.x - from.x) / d) * by, y: from.y + ((to.y - from.y) / d) * by };
}
