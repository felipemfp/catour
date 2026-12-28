import type { Phase, Solid } from "./types";

export const CAT_WIDTH = 0.5;
export const CAT_HEIGHT = 0.3;
/** Height while slipping or squeezing. */
export const FLAT_HEIGHT = 0.15;
const EPS = 1e-7;

export function height(phase: Phase): number {
  return phase === "slip" || phase === "squeeze" || phase === "duck" ? FLAT_HEIGHT : CAT_HEIGHT;
}

const besideX = (x: number, s: Solid) => x + CAT_WIDTH > s.x + EPS && x < s.x + s.w - EPS;
const besideY = (y: number, h: number, s: Solid) => y + h > s.y + EPS && y < s.y + s.h - EPS;

export function overlapsSolid(x: number, y: number, h: number, solids: Solid[]): boolean {
  return solids.some((s) => besideX(x, s) && besideY(y, h, s));
}

/** Moves the cat sideways by `dx`, stopping at the first solid in the way. */
export function sweepX(x: number, y: number, h: number, dx: number, solids: Solid[]) {
  let to = x + dx;
  let hit: Solid | undefined;
  for (const s of solids) {
    if (!besideY(y, h, s)) continue;
    if (dx > 0 && x + CAT_WIDTH <= s.x + EPS && to + CAT_WIDTH > s.x) {
      to = s.x - CAT_WIDTH;
      hit = s;
    } else if (dx < 0 && x >= s.x + s.w - EPS && to < s.x + s.w) {
      to = s.x + s.w;
      hit = s;
    }
  }
  return { to, hit };
}

/** Moves the cat up or down by `dy`, stopping at the first solid or the floor. */
export function sweepY(x: number, y: number, h: number, dy: number, solids: Solid[]) {
  let to = y + dy;
  let hit = false;
  for (const s of solids) {
    if (!besideX(x, s)) continue;
    if (dy > 0 && y + h <= s.y + EPS && to + h > s.y) {
      to = s.y - h;
      hit = true;
    } else if (dy < 0 && y >= s.y + s.h - EPS && to < s.y + s.h) {
      to = s.y + s.h;
      hit = true;
    }
  }
  if (y >= 0 && to < 0) return { to: 0, hit: true };
  return { to, hit };
}

export function supported(x: number, y: number, solids: Solid[]): boolean {
  return y <= EPS || solids.some((s) => besideX(x, s) && Math.abs(y - (s.y + s.h)) <= EPS);
}
