import type { Point } from "../game/types";
import type { Skeleton } from "./rig";

const LINKS = 9;
const LINK = 0.038;

/** Where the tail attaches: the back of the hips. */
function root(cat: Skeleton): Point {
  const a = Math.atan2(cat.hip.y - cat.mid.y, cat.hip.x - cat.mid.x);
  return { x: cat.hip.x + Math.cos(a) * 0.065, y: cat.hip.y + Math.sin(a) * 0.065 + 0.012 };
}

/** The tail at rest: it leaves the body at the pose's angle and curls along its length. */
export function restingTail(cat: Skeleton, curl: number): Point[] {
  const points = [root(cat)];
  let angle = cat.tailAngle;
  for (let i = 1; i < LINKS; i++) {
    const last = points[i - 1]!;
    points.push({ x: last.x + Math.cos(angle) * LINK, y: last.y + Math.sin(angle) * LINK });
    angle += (curl * 2 * i) / (LINKS * LINKS / 2);
  }
  return points;
}

/** How much of the cat's own movement the tail follows at once. The rest makes it stream behind. */
const CARRY = 0.8;

/** A tail that lags behind the body and settles back into its resting shape. */
export class Tail {
  private points: Point[] = [];
  private x = 0;
  private y = 0;

  reset(): void {
    this.points = [];
  }

  /** `x`, `y` is where the cat is in the world; the returned points are relative to the cat. */
  advance(cat: Skeleton, curl: number, x: number, y: number, seconds: number): Point[] {
    const rest = restingTail(cat, curl);
    const dx = (x - this.x) * (1 - CARRY);
    const dy = (y - this.y) * (1 - CARRY);
    this.x = x;
    this.y = y;
    if (this.points.length === 0) return (this.points = rest);
    const next = [rest[0]!];
    for (let i = 1; i < LINKS; i++) {
      const old = this.points[i]!;
      const pull = 1 - Math.exp(-(26 - 2 * i) * seconds);
      const px = old.x - dx + (rest[i]!.x - (old.x - dx)) * pull;
      const py = old.y - dy + (rest[i]!.y - (old.y - dy)) * pull;
      const last = next[i - 1]!;
      const d = Math.hypot(px - last.x, py - last.y) || 1;
      next.push({ x: last.x + ((px - last.x) / d) * LINK, y: last.y + ((py - last.y) / d) * LINK });
    }
    return (this.points = next);
  }
}
