import type { Phase, SimState } from "../game/types";
import { blend, type Pose } from "./rig";

/** Metres covered by one full gallop cycle. */
export const STRIDE = 1.5;

const TAU = Math.PI * 2;
/** How far a planted foot travels under the body, and the share of the cycle that takes. */
const SWEEP = 0.22;
const PLANTED = SWEEP / STRIDE;

/**
 * One foot through the cycle: planted and moving back, then lifted and swung forward.
 * `reach` stretches the swing: negative trails behind after pushing off, positive reaches
 * ahead before landing.
 */
function paw(cycle: number, lands: number, centre: number, lift: number, reach: number) {
  const t = (((cycle - lands) % 1) + 1) % 1;
  if (t < PLANTED) return { x: centre + SWEEP / 2 - t * STRIDE, y: 0 };
  const u = (t - PLANTED) / (1 - PLANTED);
  // A curve that leaves and lands at the speed of the ground, so the foot never jerks.
  const speed = -STRIDE * (1 - PLANTED);
  const h = (2 * u ** 3 - 3 * u ** 2 + 1) * (-SWEEP / 2) + (u ** 3 - 2 * u ** 2 + u) * speed * 0.35
    + (-2 * u ** 3 + 3 * u ** 2) * (SWEEP / 2) + (u ** 3 - u ** 2) * speed * 0.35;
  const when = reach < 0 ? 0.22 : 0.78;
  const stretch = reach * Math.exp(-(((u - when) / 0.2) ** 2)) * Math.min(1, u * 8, (1 - u) * 8);
  return { x: centre + h + stretch, y: lift * Math.sin(Math.PI * u) ** 0.9 };
}

/** The run. `cycle` counts strides, so feet stay planted at any speed. */
export function gallop(cycle: number): Pose {
  // 1 when stretched out in the air, -1 when gathered up with the hind feet under the chest.
  const stretch = Math.cos(TAU * (cycle - 0.32));
  const half = 0.135 + 0.032 * stretch;
  const hindNear = paw(cycle, 0, -0.06, 0.11, -0.12);
  const hindFar = paw(cycle, 0.07, -0.05, 0.1, -0.12);
  const frontNear = paw(cycle, 0.55, 0.13, 0.11, 0.1);
  const frontFar = paw(cycle, 0.47, 0.14, 0.1, 0.1);
  return {
    hipX: -half - 0.01, hipY: 0.222 + 0.012 * Math.cos(TAU * (cycle - 0.28)),
    chestX: half, chestY: 0.222 + 0.012 * Math.cos(TAU * (cycle - 0.85)),
    arch: 0.018 - 0.03 * stretch,
    headX: 0.105, headY: 0.055 + 0.006 * stretch, headTilt: -0.08, earsBack: 0.35,
    hindNearX: hindNear.x, hindNearY: hindNear.y, hindFarX: hindFar.x, hindFarY: hindFar.y,
    frontNearX: frontNear.x, frontNearY: frontNear.y, frontFarX: frontFar.x, frontFarY: frontFar.y,
    tailAngle: 2.85 - 0.15 * stretch, tailCurl: -0.5, turn: 0, moveX: 0, moveY: 0,
  };
}

const base: Pose = {
  hipX: -0.135, hipY: 0.225, chestX: 0.135, chestY: 0.225, arch: 0.015,
  headX: 0.09, headY: 0.075, headTilt: 0, earsBack: 0,
  hindNearX: -0.15, hindNearY: 0, hindFarX: -0.11, hindFarY: 0,
  frontNearX: 0.13, frontNearY: 0, frontFarX: 0.17, frontFarY: 0,
  tailAngle: 2.4, tailCurl: -0.8, turn: 0, moveX: 0, moveY: 0,
};

const leaping: Pose = {
  ...base, hipX: -0.155, chestX: 0.15, arch: -0.005, headX: 0.1, headY: 0.06, headTilt: 0.05, earsBack: 0.4,
  hindNearX: -0.36, hindNearY: 0.07, hindFarX: -0.32, hindFarY: 0.04,
  frontNearX: 0.3, frontNearY: 0.14, frontFarX: 0.33, frontFarY: 0.18,
  tailAngle: 2.95, tailCurl: 0.3, turn: 0.32,
};

const falling: Pose = {
  ...base, arch: 0.035, headX: 0.1, headY: 0.045, headTilt: -0.15, earsBack: 0.3,
  hindNearX: -0.13, hindNearY: 0.1, hindFarX: -0.09, hindFarY: 0.12,
  frontNearX: 0.22, frontNearY: 0.01, frontFarX: 0.26, frontFarY: 0.04,
  tailAngle: 2.3, tailCurl: -0.6, turn: -0.22, moveY: 0.03,
};

const flat: Pose = {
  ...base, hipX: -0.16, hipY: 0.078, chestX: 0.12, chestY: 0.075, arch: 0, headX: 0.105, headY: 0.012,
  headTilt: 0, earsBack: 1, tailAngle: 3.05, tailCurl: -0.15,
};

const sliding: Pose = {
  ...flat, hindNearX: -0.43, hindNearY: 0.03, hindFarX: -0.425, hindFarY: 0.015,
  frontNearX: 0.35, frontNearY: 0.02, frontFarX: 0.345, frontFarY: 0.005,
};

const pouncing: Pose = {
  ...base, hipX: -0.17, hipY: 0.215, chestX: 0.16, chestY: 0.225, arch: -0.012,
  headX: 0.105, headY: 0.035, headTilt: 0, earsBack: 1,
  hindNearX: -0.44, hindNearY: 0.08, hindFarX: -0.41, hindFarY: 0.05,
  frontNearX: 0.41, frontNearY: 0.19, frontFarX: 0.38, frontFarY: 0.14,
  tailAngle: 3.1, tailCurl: 0.2, turn: 0.04,
};

const braking: Pose = {
  ...base, hipX: -0.12, hipY: 0.135, chestX: 0.1, chestY: 0.205, arch: 0.03, headX: 0.07, headY: 0.09,
  headTilt: 0.05, earsBack: 0.6, hindNearX: 0.03, hindFarX: -0.02, frontNearX: 0.26, frontFarX: 0.22,
  tailAngle: 2.2, tailCurl: -0.9, moveX: -0.02,
};

/** On a wall the whole cat is turned, so "down" in the pose points into the wall. */
const landing: Pose = {
  ...base, hipX: -0.1, hipY: 0.15, chestX: 0.12, chestY: 0.17, arch: 0.045, headX: 0.075, headY: 0.075,
  earsBack: 0.8, hindNearX: -0.04, hindNearY: -0.075, hindFarX: -0.1, hindFarY: -0.1,
  frontNearX: 0.17, frontNearY: 0.003, frontFarX: 0.2, frontFarY: 0.012,
  tailAngle: 2.6, tailCurl: -0.4, turn: 1.2, moveX: -0.015,
};

const hanging: Pose = {
  ...base, hipY: 0.17, chestY: 0.18, arch: 0.02, headX: 0.09, headY: 0.06, headTilt: 0.1, earsBack: 0.5,
  hindNearX: -0.14, hindFarX: -0.07, frontNearX: 0.2, frontFarX: 0.14,
  tailAngle: 3.0, tailCurl: 0.9, turn: 1.55, moveX: 0.04, moveY: 0.04,
};

const tumbling: Pose = {
  ...base, hipX: -0.11, chestX: 0.11, arch: 0.06, headX: 0.08, headY: 0.03, headTilt: -0.3, earsBack: 0.9,
  hindNearX: -0.08, hindNearY: 0.08, hindFarX: -0.03, hindFarY: 0.1,
  frontNearX: 0.12, frontNearY: 0.08, frontFarX: 0.17, frontFarY: 0.1,
  tailAngle: 2.2, tailCurl: -1.2, moveX: -0.05,
};

const crumpled: Pose = {
  ...base, hipX: -0.13, hipY: 0.2, chestX: 0.1, chestY: 0.115, arch: 0.045, headX: 0.095, headY: -0.015,
  headTilt: -0.45, earsBack: 0.9, frontNearX: 0.27, frontFarX: 0.2, tailAngle: 2.5, tailCurl: 0.8,
};

const sitting: Pose = {
  ...base, hipX: -0.07, hipY: 0.085, chestX: 0.035, chestY: 0.235, arch: 0.03, headX: 0.045, headY: 0.105,
  hindNearX: 0.05, hindFarX: 0.02, frontNearX: 0.085, frontFarX: 0.06, tailAngle: 3.25, tailCurl: -1,
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Starts and ends a little slower than the middle. */
const ease = (t: number) => (t + t * t * (3 - 2 * t)) / 2;
const wave = (cycle: number) => Math.sin(TAU * cycle);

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

/** What the cat looks like in each phase, from the simulation state alone. */
export const POSES: Record<Phase, (s: SimState) => Pose> = {
  run: (s) => blend(base, gallop(s.x / STRIDE), clamp(s.vx / 2.5)),
  air: (s) => blend(falling, leaping, clamp(0.5 + s.vy / 12)),
  slip: () => sliding,
  pounce: () => pouncing,
  brake: () => braking,
  wall: (s) => ({ ...landing, arch: landing.arch - 0.02 * clamp(s.phaseTicks / 18) }),
  // Clinging hangs from stretched arms; climbing is bunched up and moves.
  cling: (s) => ({ ...hanging, hipX: -0.18, chestX: 0.08, arch: 0, hindNearX: -0.23, hindFarX: -0.16, frontNearX: 0.25, frontFarX: 0.21, headTilt: 0.1 + 0.12 * wave(s.phaseTicks / 90) }),
  // The cat falls off backwards and rights itself, whatever the height.
  twist: (s) => ({ ...tumbling, turn: landing.turn + (TAU - landing.turn) * ease(clamp(s.phaseTicks / 36)) }),
  stumble: (s) => {
    const t = clamp(s.phaseTicks / 48);
    return blend({ ...crumpled, headTilt: -0.45 + 0.15 * wave(t * 3) }, base, t * t);
  },
  scramble: (s) => step(hanging, s.y / 0.35, 0.07, 0.04),
  // Slip is one long slide; squeeze bunches up and stretches out like a caterpillar.
  squeeze: (s) => {
    const bunch = (1 + wave(s.x / 0.3)) / 2;
    return {
      ...sliding, hipX: -0.16 + 0.07 * bunch, chestX: 0.12 - 0.05 * bunch, arch: 0.04 * bunch,
      hindNearX: -0.43 + 0.07 * bunch, hindFarX: -0.425 + 0.07 * bunch,
      frontNearX: 0.35 - 0.05 * bunch, frontFarX: 0.345 - 0.05 * bunch, tailCurl: 0.35,
    };
  },
  // A leap across the finish line stays a leap.
  finished: (s) => (s.y > 0.02 ? POSES.air(s) : sitting),
};
