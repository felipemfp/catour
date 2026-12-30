import type { Phase, SimState } from "../game/types";
import { addScaled, blend, type Pose } from "./rig";

/** Metres covered by one full gallop cycle, at running speed and at a full sprint. */
export const STRIDE = 1.5;
const SPRINT_STRIDE = 2.4;

/** Faster running takes longer strides, not just quicker ones. */
export function strideAt(speed: number): number {
  return STRIDE + (SPRINT_STRIDE - STRIDE) * clamp((speed - 6) / 5);
}

const TAU = Math.PI * 2;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const wave = (cycle: number) => Math.sin(TAU * cycle);

/** How far a planted foot travels under the body. */
const SWEEP = 0.36;

/** A foot's path while it is lifted: when (0 to 1), and where relative to the middle of the cat. */
export type Swing = readonly (readonly [when: number, x: number, y: number])[];

/** Pushes off far behind, stays stretched, folds up under the hip and lands under the chest. */
const HIND: Swing = [
  [0, -0.3, 0], [0.15, -0.435, 0.08], [0.33, -0.385, 0.13], [0.55, -0.17, 0.115], [0.76, 0.04, 0.085], [0.91, 0.105, 0.035], [1, 0.06, 0],
];
/** Trails under the belly, folds below the chest and reaches far ahead to land. */
const FRONT: Swing = [
  [0, -0.06, 0], [0.13, -0.14, 0.045], [0.3, -0.08, 0.095], [0.5, 0.09, 0.115], [0.72, 0.29, 0.13], [0.88, 0.365, 0.075], [1, 0.3, 0],
];

/** One foot through the cycle: planted and moving back with the ground for `sweep`, then along its swing. */
export function paw(cycle: number, lands: number, swing: Swing, stride: number, sweep = SWEEP) {
  const t = (((cycle - lands) % 1) + 1) % 1;
  const planted = sweep / stride; // share of the cycle
  if (t < planted) return { x: swing.at(-1)![1] - t * stride, y: 0 };
  const u = (t - planted) / (1 - planted);
  // Leaves and lands at the speed of the ground, so the foot never jerks.
  const ground = -stride * (1 - planted);
  let i = 1;
  while (i < swing.length - 1 && u > swing[i]![0]) i++;
  const [from, to] = [swing[i - 1]!, swing[i]!];
  const slope = (k: number, axis: 1 | 2) => {
    if (k === 0 || k === swing.length - 1) return axis === 1 ? ground * 0.6 : (k === 0 ? 0.3 : -0.3);
    return (swing[k + 1]![axis] - swing[k - 1]![axis]) / (swing[k + 1]![0] - swing[k - 1]![0]);
  };
  const width = to[0] - from[0];
  const v = (u - from[0]) / width;
  const at = (axis: 1 | 2) =>
    (2 * v ** 3 - 3 * v ** 2 + 1) * from[axis] + (v ** 3 - 2 * v ** 2 + v) * width * slope(i - 1, axis)
    + (-2 * v ** 3 + 3 * v ** 2) * to[axis] + (v ** 3 - v ** 2) * width * slope(i, axis);
  return { x: at(1), y: Math.max(0, at(2)) };
}

/**
 * The run: a rotary gallop. The hind feet push off (0 to 0.3), the cat flies stretched out
 * (0.4), the front feet land one after the other (0.5 to 0.8), and the body coils up in the
 * air so the hind feet land ahead of where the front feet were (0.9).
 */
export function gallop(cycle: number, stride = STRIDE): Pose {
  // 1 when stretched out, -1 when coiled up.
  const stretch = Math.cos(TAU * (cycle - 0.38));
  const half = 0.132 + 0.044 * stretch;
  // Up during both flights, down while feet carry the weight.
  const bob = 0.01 * Math.cos(2 * TAU * (cycle - 0.4));
  const hipY = 0.216 + bob + 0.02 * Math.cos(TAU * (cycle - 0.66));
  const chestY = 0.216 + bob + 0.02 * Math.cos(TAU * (cycle - 0.2));
  const hindNear = paw(cycle, 0, HIND, stride);
  const hindFar = paw(cycle, 0.08, HIND, stride);
  const frontNear = paw(cycle, 0.56, FRONT, stride);
  const frontFar = paw(cycle, 0.48, FRONT, stride);
  return {
    hipX: -half - 0.012, hipY, chestX: half, chestY,
    arch: 0.022 - 0.038 * stretch,
    // The head stays level while the body works underneath it.
    headX: 0.1 + 0.012 * stretch, headY: 0.278 - chestY, headTilt: -0.05, earsBack: 0,
    hindNearX: hindNear.x, hindNearY: hindNear.y, hindFarX: hindFar.x, hindFarY: hindFar.y,
    frontNearX: frontNear.x, frontNearY: frontNear.y, frontFarX: frontFar.x, frontFarY: frontFar.y,
    // The tail answers the hips a moment later.
    tailAngle: 2.95 + 0.3 * Math.cos(TAU * (cycle - 0.8)), tailCurl: -0.35 - 0.5 * Math.cos(TAU * (cycle - 0.62)),
    turn: 0, moveX: 0, moveY: 0,
  };
}

const base: Pose = {
  hipX: -0.135, hipY: 0.225, chestX: 0.135, chestY: 0.225, arch: 0.015,
  headX: 0.09, headY: 0.075, headTilt: 0, earsBack: 0,
  hindNearX: -0.15, hindNearY: 0, hindFarX: -0.11, hindFarY: 0,
  frontNearX: 0.13, frontNearY: 0, frontFarX: 0.17, frontFarY: 0,
  tailAngle: 2.4, tailCurl: -0.8, turn: 0, moveX: 0, moveY: 0,
};

/**
 * A leap, as a cat really does it, by how fast it is rising: push off with the front paws
 * folded, reach forward, fly long and level, tip over, and stretch the front legs down.
 */
const LEAP: readonly (readonly [vy: number, pose: Pose])[] = [
  [-8.5, {
    ...base, hipX: -0.13, chestX: 0.13, arch: 0.036, headX: 0.105, headY: 0.055, headTilt: 0.2, earsBack: 0,
    hindNearX: -0.14, hindNearY: 0.115, hindFarX: -0.09, hindFarY: 0.1, frontNearX: 0.24, frontNearY: 0.03, frontFarX: 0.29, frontFarY: 0.055,
    tailAngle: 2.35, tailCurl: -0.9, turn: -0.3, moveY: 0.055,
  }],
  [-4.5, {
    ...base, hipX: -0.15, chestX: 0.15, arch: 0.016, headX: 0.105, headY: 0.05, headTilt: 0.13, earsBack: 0,
    hindNearX: -0.25, hindNearY: 0.085, hindFarX: -0.2, hindFarY: 0.075, frontNearX: 0.31, frontNearY: 0.045, frontFarX: 0.35, frontFarY: 0.075,
    tailAngle: 2.6, tailCurl: -0.6, turn: -0.2, moveY: 0.04,
  }],
  [0, {
    ...base, hipX: -0.168, chestX: 0.162, arch: 0.002, headX: 0.105, headY: 0.045, headTilt: 0, earsBack: 0,
    hindNearX: -0.34, hindNearY: 0.06, hindFarX: -0.295, hindFarY: 0.045, frontNearX: 0.355, frontNearY: 0.095, frontFarX: 0.385, frontFarY: 0.125,
    tailAngle: 2.75, tailCurl: -0.2, moveY: 0.03,
  }],
  [4.5, {
    ...base, hipX: -0.168, chestX: 0.16, arch: -0.01, headX: 0.105, headY: 0.045, headTilt: -0.17, earsBack: 0,
    hindNearX: -0.41, hindNearY: 0.03, hindFarX: -0.375, hindFarY: 0.005, frontNearX: 0.31, frontNearY: 0.15, frontFarX: 0.34, frontFarY: 0.175,
    tailAngle: 2.85, tailCurl: 0.1, turn: 0.27, moveY: 0.015,
  }],
  [8.5, {
    ...base, hipX: -0.16, chestX: 0.155, arch: -0.008, headX: 0.1, headY: 0.055, headTilt: -0.28, earsBack: 0,
    hindNearX: -0.365, hindNearY: 0.005, hindFarX: -0.33, hindFarY: -0.02, frontNearX: 0.2, frontNearY: 0.1, frontFarX: 0.235, frontFarY: 0.125,
    tailAngle: 2.9, tailCurl: 0.3, turn: 0.42,
  }],
];

/** The leap pose for a vertical speed, on a smooth curve through the poses above. */
function leapAt(vy: number): Pose {
  const v = Math.min(8.5, Math.max(-8.5, vy));
  let i = 1;
  while (i < LEAP.length - 1 && v > LEAP[i]![0]) i++;
  const [low, a] = LEAP[i - 1]!;
  const [high, b] = LEAP[i]!;
  const width = high - low;
  const t = (v - low) / width;
  const slope = (k: number) => {
    const [from, to] = [LEAP[Math.max(0, k - 1)]!, LEAP[Math.min(LEAP.length - 1, k + 1)]!];
    return addScaled(to[1], from[1], -1, width / (to[0] - from[0]));
  };
  const middle = addScaled(addScaled(a, a, 2 * t ** 3 - 3 * t ** 2), b, -2 * t ** 3 + 3 * t ** 2);
  return addScaled(addScaled(middle, slope(i - 1), t ** 3 - 2 * t ** 2 + t), slope(i), t ** 3 - t ** 2);
}

const flat: Pose = {
  ...base, hipX: -0.16, hipY: 0.078, chestX: 0.12, chestY: 0.075, arch: 0, headX: 0.105, headY: 0.012,
  headTilt: 0, earsBack: 0.35, tailAngle: 3.05, tailCurl: -0.15,
};

const sliding: Pose = {
  ...flat, hindNearX: -0.435, hindNearY: 0.03, hindFarX: -0.425, hindFarY: 0.015,
  frontNearX: 0.35, frontNearY: 0.02, frontFarX: 0.345, frontFarY: 0.014,
};

const braking: Pose = {
  ...base, hipX: -0.12, hipY: 0.135, chestX: 0.1, chestY: 0.205, arch: 0.03, headX: 0.07, headY: 0.09,
  headTilt: 0.05, earsBack: 0.1, hindNearX: 0.03, hindFarX: -0.02, frontNearX: 0.26, frontFarX: 0.22,
  tailAngle: 2.2, tailCurl: -0.9, moveX: -0.02,
};

/** On a wall the whole cat is turned, so "down" in the pose points into the wall. */
const landing: Pose = {
  ...base, hipX: -0.1, hipY: 0.15, chestX: 0.12, chestY: 0.17, arch: 0.045, headX: 0.075, headY: 0.075,
  earsBack: 0.15, hindNearX: -0.04, hindNearY: -0.075, hindFarX: -0.1, hindFarY: -0.1,
  frontNearX: 0.17, frontNearY: 0.003, frontFarX: 0.2, frontFarY: 0.012,
  tailAngle: 2.6, tailCurl: -0.4, turn: 1.2, moveX: -0.015,
};

const hanging: Pose = {
  ...base, hipY: 0.17, chestY: 0.18, arch: 0.02, headX: 0.09, headY: 0.06, headTilt: 0.1, earsBack: 0.1,
  hindNearX: -0.14, hindFarX: -0.07, frontNearX: 0.2, frontFarX: 0.14,
  tailAngle: 3.0, tailCurl: 0.9, turn: 1.55, moveX: 0.04, moveY: 0.04,
};

const tumbling: Pose = {
  ...base, hipX: -0.11, chestX: 0.11, arch: 0.06, headX: 0.08, headY: 0.03, headTilt: -0.3, earsBack: 0.4,
  hindNearX: -0.08, hindNearY: 0.08, hindFarX: -0.03, hindFarY: 0.1,
  frontNearX: 0.12, frontNearY: 0.08, frontFarX: 0.17, frontFarY: 0.1,
  tailAngle: 2.2, tailCurl: -1.2, moveX: -0.05,
};

const crumpled: Pose = {
  ...base, hipX: -0.13, hipY: 0.2, chestX: 0.1, chestY: 0.115, arch: 0.045, headX: 0.095, headY: -0.015,
  headTilt: -0.45, earsBack: 0.5, frontNearX: 0.27, frontFarX: 0.2, tailAngle: 2.5, tailCurl: 0.8,
};

const sitting: Pose = {
  ...base, hipX: -0.07, hipY: 0.085, chestX: 0.035, chestY: 0.235, arch: 0.03, headX: 0.045, headY: 0.105,
  hindNearX: 0.05, hindFarX: 0.02, frontNearX: 0.085, frontFarX: 0.06, tailAngle: 3.25, tailCurl: -1,
};

/** Starts and ends a little slower than the middle. */
const ease = (t: number) => (t + t * t * (3 - 2 * t)) / 2;

/** Kicks the legs in the air, near and far ones in turn. */
function paddle(pose: Pose, cycle: number, size: number, lift = size): Pose {
  const a = wave(cycle) * size;
  const b = wave(cycle + 0.25) * lift;
  return {
    ...pose,
    hindNearX: pose.hindNearX + a, hindNearY: pose.hindNearY + b, hindFarX: pose.hindFarX - a, hindFarY: pose.hindFarY - b,
    frontNearX: pose.frontNearX - a, frontNearY: pose.frontNearY + b, frontFarX: pose.frontFarX + a, frontFarY: pose.frontFarY - b,
  };
}

/** Moves the feet in turn, for crawling and climbing. Opposite legs move together. */
function step(pose: Pose, cycle: number, length: number, lift: number): Pose {
  const a = wave(cycle);
  const up = (c: number) => lift * Math.max(0, Math.cos(TAU * c));
  return {
    ...pose,
    hindNearX: pose.hindNearX + a * length, hindNearY: up(cycle),
    frontFarX: pose.frontFarX + a * length, frontFarY: up(cycle),
    hindFarX: pose.hindFarX - a * length, hindFarY: up(cycle + 0.5),
    frontNearX: pose.frontNearX - a * length, frontNearY: up(cycle + 0.5),
  };
}

/**
 * Where in the stride the cat starts running after another phase. A leap lands on the front
 * feet; getting up from a stretched pose starts stretched; otherwise the hind feet are about
 * to land and push off.
 */
export function strideAfter(phase: Phase): number {
  if (phase === "air") return 0.42;
  return phase === "slip" || phase === "squeeze" ? 0.4 : 0.9;
}

/** What the cat looks like in each phase. `cycle` counts strides since the run began. */
export const POSES: Record<Phase, (s: SimState, cycle?: number) => Pose> = {
  run: (s, cycle = s.x / STRIDE) => blend(base, gallop(cycle, strideAt(s.vx)), clamp(s.vx / 2.5)),
  air: (s) => leapAt(s.vy),
  slip: (s) => paddle(sliding, s.phaseTicks / 30, 0.014, 0.002),
  // A sprint: the same gallop, lower and flatter.
  pounce: (s, cycle = s.x / STRIDE) => {
    const sprint = gallop(cycle, strideAt(s.vx));
    return { ...sprint, hipY: sprint.hipY - 0.02, chestY: sprint.chestY - 0.03, headY: sprint.headY + 0.005, headX: 0.115, earsBack: 0.15, tailCurl: 0.1 };
  },
  // Skidding, with quick little steps.
  brake: (s) => step(braking, s.phaseTicks / 16, 0.025, 0.02),
  wall: (s) => ({ ...landing, arch: landing.arch - 0.02 * clamp(s.phaseTicks / 18) }),
  // Clinging hangs from stretched arms; climbing is bunched up and moves.
  cling: (s) => paddle({ ...hanging, hipX: -0.18, chestX: 0.08, arch: 0, hindNearX: -0.23, hindFarX: -0.16, frontNearX: 0.25, frontFarX: 0.21, headTilt: 0.1 + 0.12 * wave(s.phaseTicks / 90) }, s.phaseTicks / 60, 0.012),
  // The cat falls off backwards and rights itself, whatever the height.
  twist: (s) => paddle({ ...tumbling, turn: landing.turn + (TAU - landing.turn) * ease(clamp(s.phaseTicks / 36)) }, s.phaseTicks / 30, 0.025),
  stumble: (s) => {
    const t = clamp(s.phaseTicks / 48);
    return blend({ ...crumpled, headTilt: -0.45 + 0.15 * wave(t * 3) }, base, t * t);
  },
  scramble: (s) => step(hanging, s.y / 0.35, 0.07, 0.04),
  // Slip is one long slide; squeeze bunches up and stretches out like a caterpillar.
  squeeze: (s) => {
    const bunch = (1 + wave(s.x / 0.3)) / 2;
    return paddle({
      ...sliding, hipX: -0.16 + 0.07 * bunch, chestX: 0.12 - 0.05 * bunch, arch: 0.04 * bunch,
      hindNearX: -0.43 + 0.07 * bunch, hindFarX: -0.425 + 0.07 * bunch,
      frontNearX: 0.35 - 0.05 * bunch, frontFarX: 0.345 - 0.05 * bunch, tailCurl: 0.35,
    }, s.x / 0.3, 0.015, 0.0015);
  },
  ride: () => sitting,
  duck: (s) => POSES.slip(s),
  // A leap across the finish line stays a leap. Some levels end high up, so the height says nothing.
  finished: (s) => (s.vy !== 0 ? POSES.air(s) : sitting),
};
