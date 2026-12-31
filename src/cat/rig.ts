import type { Point } from "../game/types";

/**
 * A pose, in metres. The cat faces right, `x = 0` is the middle of its collision box and
 * `y = 0` is the ground. Every value is a plain number, so any two poses can be blended.
 */
export interface Pose {
  hipX: number; hipY: number;
  chestX: number; chestY: number;
  /** How far the middle of the back rises above a straight line from hip to chest. */
  arch: number;
  headX: number; headY: number;
  /** Radians; positive looks up. */
  headTilt: number;
  /** 0 is ears up, 1 is ears flat. */
  earsBack: number;
  /** Where the toes want to be: near hind, far hind, near front, far front. */
  hindNearX: number; hindNearY: number;
  hindFarX: number; hindFarY: number;
  frontNearX: number; frontNearY: number;
  frontFarX: number; frontFarY: number;
  /** Direction the tail leaves the body, in radians, and how much it curls along its length. */
  tailAngle: number; tailCurl: number;
  /** Turns the whole cat around `PIVOT`, then moves it. */
  turn: number; moveX: number; moveY: number;
}

/** `tip` is the end of the paw, which bends at `toe`. */
export interface Leg { root: Point; knee: Point; ankle: Point; toe: Point; tip: Point }

export interface Skeleton {
  hip: Point; mid: Point; chest: Point; head: Point;
  /** Which way the head points, in radians. */
  headAngle: number;
  /** Near hind, far hind, near front, far front. */
  legs: Leg[];
  tailAngle: number;
}

/** Upper leg, lower leg and foot, in metres. */
export const BONES = {
  hind: [0.112, 0.112, 0.07],
  front: [0.1, 0.105, 0.035],
} as const;

export const PIVOT: Point = { x: 0, y: 0.2 };

/** `a - b`. Turning goes the short way round, so a full twist can end in an upright pose. */
export function difference(a: Pose, b: Pose): Pose {
  const out = addScaled(a, b, -1);
  out.turn = Math.atan2(Math.sin(out.turn), Math.cos(out.turn));
  return out;
}

/** `(a + b * scale) * size`. */
export function addScaled(a: Pose, b: Pose, scale: number, size = 1): Pose {
  const out = {} as Pose;
  for (const key of Object.keys(a) as (keyof Pose)[]) out[key] = (a[key] + b[key] * scale) * size;
  return out;
}

export function blend(a: Pose, b: Pose, t: number): Pose {
  return addScaled(a, difference(b, a), t);
}

/** Finds the joints for a pose. Bones never stretch: a toe out of reach is pulled closer. */
export function solve(p: Pose): Skeleton {
  const hip = { x: p.hipX, y: p.hipY };
  const chest = { x: p.chestX, y: p.chestY };
  const length = Math.hypot(chest.x - hip.x, chest.y - hip.y) || 1;
  const mid = {
    x: (hip.x + chest.x) / 2 - ((chest.y - hip.y) / length) * p.arch,
    y: (hip.y + chest.y) / 2 + ((chest.x - hip.x) / length) * p.arch,
  };
  const place = (q: Point): Point => {
    const x = q.x - PIVOT.x;
    const y = q.y - PIVOT.y;
    const cos = Math.cos(p.turn);
    const sin = Math.sin(p.turn);
    return { x: PIVOT.x + x * cos - y * sin + p.moveX, y: PIVOT.y + x * sin + y * cos + p.moveY };
  };
  const hindRoot = { x: hip.x + 0.005, y: hip.y - 0.015 };
  const frontRoot = { x: chest.x + 0.005, y: chest.y - 0.02 };
  const legs = [
    leg(hindRoot, { x: p.hindNearX, y: p.hindNearY }, BONES.hind, 1),
    leg(hindRoot, { x: p.hindFarX, y: p.hindFarY }, BONES.hind, 1),
    leg(frontRoot, { x: p.frontNearX, y: p.frontNearY }, BONES.front, -1),
    leg(frontRoot, { x: p.frontFarX, y: p.frontFarY }, BONES.front, -1),
  ];
  return {
    hip: place(hip),
    mid: place(mid),
    chest: place(chest),
    head: place({ x: chest.x + p.headX, y: chest.y + p.headY }),
    headAngle: p.headTilt + p.turn,
    legs: legs.map((l) => ({ root: place(l.root), knee: place(l.knee), ankle: place(l.ankle), toe: place(l.toe), tip: place(l.tip) })),
    tailAngle: p.tailAngle + p.turn,
  };
}

const MIN_DROP = 0.1;

/** How far the foot leans away from the line of the leg. A lifted hind foot trails behind. */
function heel(root: Point, want: Point, bend: 1 | -1): number {
  if (bend === -1) return -0.25;
  const behind = clamp((root.x - want.x - 0.04) / 0.14) * clamp(want.y / 0.06);
  return 0.55 - 0.95 * behind;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** `bend` is 1 for a knee, which points forward, and -1 for an elbow, which points back. */
export function leg(root: Point, want: Point, bones: readonly [number, number, number], bend: 1 | -1): Leg {
  const [upper, lower, foot] = bones;
  // Close to the body the direction to the foot spins quickly, so treat it as further down.
  const lean = Math.atan2(Math.max(MIN_DROP, root.y - want.y), root.x - want.x) + heel(root, want, bend);
  const lift = { x: Math.cos(lean) * foot, y: Math.sin(lean) * foot };
  const ankle = { x: want.x + lift.x, y: want.y + lift.y };
  const dx = ankle.x - root.x;
  const dy = ankle.y - root.y;
  const wanted = Math.hypot(dx, dy) || 1e-6;
  const reach = Math.min(upper + lower - 1e-4, Math.max(Math.abs(upper - lower) + 0.02, wanted));
  ankle.x = root.x + (dx / wanted) * reach;
  ankle.y = root.y + (dy / wanted) * reach;
  const angle = Math.atan2(dy, dx);
  const inner = Math.acos((upper * upper + reach * reach - lower * lower) / (2 * upper * reach));
  const knee = {
    x: root.x + Math.cos(angle + inner * bend) * upper,
    y: root.y + Math.sin(angle + inner * bend) * upper,
  };
  const toe = { x: ankle.x - lift.x, y: ankle.y - lift.y };
  const paw = pawAngle(root, ankle, toe, bend);
  return { root, knee, ankle, toe, tip: { x: toe.x + Math.cos(paw) * PAW_LENGTH, y: toe.y + Math.sin(paw) * PAW_LENGTH } };
}

const PAW_LENGTH = 0.036;

/**
 * A paw lies flat on the ground. Lifted, it follows the foot, so it peels off and trails
 * behind; a front paw also folds under the leg, then opens as it reaches ahead to land.
 */
function pawAngle(root: Point, ankle: Point, toe: Point, bend: 1 | -1): number {
  const along = Math.atan2(toe.y - ankle.y, toe.x - ankle.x);
  const ahead = clamp((toe.x - root.x) / 0.12);
  const fold = bend === -1 ? 1.3 * (1 - ahead) - 0.4 * ahead : 0.3;
  const angle = (along - fold) * clamp((toe.y - 0.001) / 0.05);
  // Near the ground the end of the paw must not dig in.
  const lowest = Math.asin(Math.min(1, Math.max(0, toe.y + 0.003) / PAW_LENGTH)) + clamp((toe.y - 0.033) / 0.03) * Math.PI;
  return Math.max(angle, -lowest);
}
