import { paw, type Swing } from "../cat/poses";
import { leg, type Leg } from "../cat/rig";
import type { Point } from "../game/types";

/**
 * The dog is posed in the measures of the cat's rig, so that both share the way legs bend,
 * and drawn this many times as large.
 */
export const SIZE = 2;
/** Metres covered by one gallop cycle. It never changes, so no foot slides, whatever the speed. */
export const STRIDE = 2.5;

/** A pose, in measures of the rig. The dog faces right and `y = 0` is the ground. */
export interface DogPose {
  hipX: number; hipY: number;
  chestX: number; chestY: number;
  arch: number;
  headX: number; headY: number;
  /** Radians; positive looks up. */
  headTilt: number;
  /** 0 is a closed mouth, 1 is wide open. */
  jaw: number;
  /** Where the ear points, in radians: 0 hangs straight down, negative streams behind. */
  ear: number;
  /** Direction of the tail, in radians. */
  tail: number;
  hindNearX: number; hindNearY: number;
  hindFarX: number; hindFarY: number;
  frontNearX: number; frontNearY: number;
  frontFarX: number; frontFarY: number;
}

export interface DogSkeleton {
  hip: Point; mid: Point; chest: Point; head: Point;
  /** Near hind, far hind, near front, far front. */
  legs: Leg[];
}

const HIND_BONES = [0.115, 0.115, 0.085] as const;
const FRONT_BONES = [0.115, 0.115, 0.04] as const;

export function solveDog(p: DogPose): DogSkeleton {
  const [hip, chest] = [{ x: p.hipX, y: p.hipY }, { x: p.chestX, y: p.chestY }];
  const hind = { x: hip.x, y: hip.y - 0.015 };
  const front = { x: chest.x + 0.01, y: chest.y - 0.025 };
  return {
    hip, chest,
    mid: { x: (hip.x + chest.x) / 2, y: (hip.y + chest.y) / 2 + p.arch },
    head: { x: p.headX, y: p.headY },
    legs: [
      leg(hind, { x: p.hindNearX, y: p.hindNearY }, HIND_BONES, 1),
      leg(hind, { x: p.hindFarX, y: p.hindFarY }, HIND_BONES, 1),
      leg(front, { x: p.frontNearX, y: p.frontNearY }, FRONT_BONES, -1),
      leg(front, { x: p.frontFarX, y: p.frontFarY }, FRONT_BONES, -1),
    ],
  };
}

export function mix(a: DogPose, b: DogPose, t: number): DogPose {
  const out = {} as DogPose;
  for (const key of Object.keys(a) as (keyof DogPose)[]) out[key] = a[key] + (b[key] - a[key]) * t;
  return out;
}

const TAU = Math.PI * 2;
/** How far a planted foot travels under the body. */
const SWEEP = 0.27;
/** Pushes off behind, folds up and lands under the belly. */
const HIND: Swing = [
  [0, -0.24, 0], [0.16, -0.345, 0.07], [0.34, -0.3, 0.125], [0.56, -0.13, 0.115], [0.76, 0.04, 0.085], [0.91, 0.08, 0.035], [1, 0.03, 0],
];
/** Folds below the chest and reaches ahead. */
const FRONT: Swing = [
  [0, -0.01, 0], [0.13, -0.08, 0.05], [0.3, -0.03, 0.1], [0.5, 0.12, 0.13], [0.72, 0.27, 0.12], [0.88, 0.315, 0.065], [1, 0.26, 0],
];

const HEAD_X = 0.2;
/** How far the tip of the nose is in front of the middle of the running dog, in metres. The head keeps still. */
export const NOSE = (HEAD_X + 0.117) * SIZE;

/** The gallop, for a dog whose nose is at `x`: the same legs in the same order as the cat's, in a heavier body. */
export function running(x: number): DogPose {
  const cycle = x / STRIDE;
  const stride = STRIDE / SIZE;
  const stretch = Math.cos(TAU * (cycle - 0.38));
  const bob = 0.008 * Math.cos(2 * TAU * (cycle - 0.4));
  const half = 0.122 + 0.026 * stretch;
  const [hindNear, hindFar] = [paw(cycle, 0, HIND, stride, SWEEP), paw(cycle, 0.09, HIND, stride, SWEEP)];
  const [frontNear, frontFar] = [paw(cycle, 0.57, FRONT, stride, SWEEP), paw(cycle, 0.47, FRONT, stride, SWEEP)];
  return {
    hipX: -half, hipY: 0.223 + bob + 0.016 * Math.cos(TAU * (cycle - 0.66)),
    chestX: half, chestY: 0.216 + bob + 0.014 * Math.cos(TAU * (cycle - 0.2)),
    arch: 0.012 - 0.022 * stretch,
    headX: HEAD_X, headY: 0.335 + 0.014 * Math.cos(TAU * (cycle - 0.2)), headTilt: 0,
    jaw: 0.45 + 0.12 * Math.cos(TAU * cycle),
    // The ears and the tail follow a moment later, and flap.
    ear: -0.95 + 0.55 * Math.cos(TAU * (cycle - 0.45)), tail: 2.45 + 0.35 * Math.cos(TAU * (cycle - 0.85)),
    hindNearX: hindNear.x, hindNearY: hindNear.y, hindFarX: hindFar.x, hindFarY: hindFar.y,
    frontNearX: frontNear.x, frontNearY: frontNear.y, frontFarX: frontFar.x, frontFarY: frontFar.y,
  };
}

/** All four feet against the ground, and the ears still flying. */
export const SKID: DogPose = {
  hipX: -0.125, hipY: 0.135, chestX: 0.095, chestY: 0.2, arch: 0.02, headX: 0.15, headY: 0.33, headTilt: 0.15, jaw: 0, ear: 0.7, tail: 2.1,
  hindNearX: 0.02, hindNearY: 0, hindFarX: -0.03, hindFarY: 0, frontNearX: 0.24, frontNearY: 0, frontFarX: 0.2, frontFarY: 0,
};

/** When the barks of a round begin, in seconds: two quick ones, then a breath. */
const BARKS = [0, 0.32];
const ROUND = 1.1;
const BARK_SECONDS = 0.24;

/** How many barks have begun after so many seconds. */
export function barksBy(seconds: number): number {
  if (seconds < 0) return 0;
  return Math.floor(seconds / ROUND) * BARKS.length + BARKS.filter((start) => seconds % ROUND >= start).length;
}

/** How far into a bark the dog is, from 0 to 1, or null between two of them. */
export function barkAt(seconds: number): number | null {
  const t = seconds % ROUND;
  const begun = BARKS.findLast((start) => t >= start)!;
  return t - begun < BARK_SECONDS ? (t - begun) / BARK_SECONDS : null;
}

/** Looks up and barks. With every bark the front feet leave the ground. */
export function barking(seconds: number): DogPose {
  const bark = barkAt(seconds);
  const up = bark === null ? 0 : Math.sin(Math.PI * bark);
  return {
    hipX: -0.12, hipY: 0.25 - 0.025 * up, chestX: 0.105, chestY: 0.262 + 0.035 * up, arch: 0.006,
    headX: 0.165, headY: 0.385 + 0.045 * up, headTilt: 0.62 + 0.13 * up, jaw: up, ear: 0.1 - 0.5 * up,
    tail: 2 + 0.38 * Math.sin((TAU * seconds * 3) / ROUND),
    hindNearX: -0.13, hindNearY: 0, hindFarX: -0.08, hindFarY: 0,
    frontNearX: 0.11 + 0.05 * up, frontNearY: 0.055 * up, frontFarX: 0.15 + 0.05 * up, frontFarY: 0.075 * up,
  };
}
