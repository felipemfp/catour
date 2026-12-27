import type { Phase, SimState } from "../game/types";
import { POSES, strideAfter, strideAt } from "./poses";
import { addScaled, difference, solve, type Pose } from "./rig";

/** How long a change between poses takes. */
const BLEND_SECONDS = 0.18;
/** A leap is an explosion, so its pose arrives sooner. */
const LEAP_BLEND_SECONDS = 0.12;
/** Gravity never changes the speed this much in a frame; hitting a ceiling does. */
const BUMP = 3;
/** How long the cat takes to sink into a landing and stand up again, and how deep it goes. */
const LANDING_SECONDS = 0.26;
const LANDING_DEPTH = 0.06;

/**
 * Follows the simulation and returns the pose to draw. On a phase change it keeps the
 * difference between what was shown and the new pose, then lets that difference fade, so
 * the cat never jumps even when both poses are moving.
 */
export class CatAnimator {
  private phase: Phase | null = null;
  private tick = 0;
  private entered = 0;
  private vy = 0;
  private x = 0;
  private cycle = 0;
  private impact = 0;
  private sinceLanding = 1;
  private shown: Pose | null = null;
  private offset: Pose | null = null;
  private progress = 1;
  private blendSeconds = BLEND_SECONDS;

  advance(state: SimState, seconds: number): Pose {
    if (state.tick < this.tick) {
      this.phase = this.shown = this.offset = null;
      this.sinceLanding = 1;
    }
    const striding = (phase: Phase | null) => phase === "run" || phase === "pounce";
    if (this.phase === null) this.cycle = 0;
    else if (striding(state.phase) && !striding(this.phase)) this.cycle = strideAfter(this.phase);
    else this.cycle += Math.max(0, state.x - this.x) / strideAt(state.vx);
    this.x = state.x;
    const target = POSES[state.phase](state, this.cycle);
    // The step the phase began on. A late jump off an edge enters "air" again without leaving it.
    const entered = state.tick - state.phaseTicks;
    if (state.phase !== this.phase || entered !== this.entered || Math.abs(state.vy - this.vy) > BUMP) {
      this.offset = this.shown && difference(this.shown, target);
      this.progress = 0;
      const leaping = state.phase === "air" && state.vy > 5 && striding(this.phase);
      this.blendSeconds = leaping ? LEAP_BLEND_SECONDS : BLEND_SECONDS;
    }
    this.sinceLanding += seconds;
    if (this.phase === "air" && state.phase !== "air" && striding(state.phase)) {
      this.impact = Math.min(1, Math.max(0, -this.vy / 8.5));
      this.sinceLanding = 0;
    }
    this.phase = state.phase;
    this.tick = state.tick;
    this.entered = entered;
    this.vy = state.vy;
    this.progress = Math.min(1, this.progress + seconds / this.blendSeconds);
    // Halfway between steady and fully eased: a full ease moves too fast in the middle.
    const t = this.progress;
    const eased = (t + t * t * (3 - 2 * t)) / 2;
    this.shown = target;
    if (this.offset) {
      this.shown = addScaled(target, this.offset, 1 - eased);
      // Turning is the largest movement, so it gets a steady rate.
      this.shown.turn = target.turn + this.offset.turn * (1 - t);
      // Getting up, the body rises first. Otherwise the legs fold through themselves.
      const rise = Math.max(0, 1 - eased * 2);
      if (this.offset.hipY < 0) this.shown.hipY = target.hipY + this.offset.hipY * rise;
      if (this.offset.chestY < 0) this.shown.chestY = target.chestY + this.offset.chestY * rise;
    }
    // The front legs take the weight first, then the hind legs.
    const sink = (delay: number) => {
      const t = Math.min(1, Math.max(0, this.sinceLanding / LANDING_SECONDS - delay) / (1 - delay));
      return LANDING_DEPTH * this.impact * Math.sin(Math.PI * t) ** 2;
    };
    if (striding(state.phase) && this.sinceLanding < LANDING_SECONDS) {
      this.shown = { ...this.shown, hipY: this.shown.hipY - sink(0.25), chestY: this.shown.chestY - sink(0) };
    }
    // Turning upright off a wall swings the paws through the floor; lifting them then would whip them.
    const upright = !this.offset || Math.abs(this.offset.turn) < 0.8;
    // On a wall "down" is sideways, and in the air there is no floor.
    const nearFloor = upright && !["wall", "cling", "scramble", "twist", "air"].includes(state.phase);
    if (nearFloor) this.shown = liftPaws(this.shown);
    return this.shown;
  }
}

const FEET = ["hindNearY", "hindFarY", "frontNearY", "frontFarY"] as const;

/** While poses blend, a paw can end up below the floor. Raises just that paw. */
function liftPaws(pose: Pose): Pose {
  const out = { ...pose };
  // Raising a paw also swings it a little when the cat is tilted, so check again.
  for (let i = 0; i < 3; i++) {
    solve(out).legs.forEach(({ toe }, leg) => {
      if (toe.y < 0) out[FEET[leg]!] -= toe.y;
    });
  }
  return out;
}
