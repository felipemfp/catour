import { CAT_HEIGHT, FLAT_HEIGHT, height, overlapsSolid, supported, sweepX, sweepY } from "./collide";
import { TICKS_PER_SECOND, type Level, type Move, type Phase, type SimState } from "./types";

const DT = 1 / TICKS_PER_SECOND;

// Speeds in metres per second, accelerations in metres per second squared.
const RUN_SPEED = 6;
const GROUND_ACCEL = 12;
const AIR_ACCEL = 20;
const GRAVITY = 28;
const MAX_FALL = 20;
const STUMBLE_SPEED = 1.5;
const CLIMB_SPEED = 2.5;
const CLIMB_OUT_SPEED = 2;
const SQUEEZE_SPEED = 1.2;

// Durations in steps.
const STUMBLE = 48;

/** How far ahead to look when checking whether something is touching the cat's front. */
const REACH = 0.02;

export function initialState(): SimState {
  return { tick: 0, x: 0, y: 0, vx: 0, vy: 0, phase: "run", phaseTicks: 0, facing: 1 };
}

function enter(s: SimState, phase: Phase): void {
  s.phase = phase;
  s.phaseTicks = 0;
}

function towards(value: number, target: number, change: number): number {
  return value < target ? Math.min(target, value + change) : Math.max(target, value - change);
}

/** Advances the run by one step. Pure: the same inputs always give the same result. */
export function step(state: SimState, _moves: Move[], level: Level): SimState {
  if (state.phase === "finished") return state;
  const s = { ...state, tick: state.tick + 1, phaseTicks: state.phaseTicks + 1 };
  if (s.phase === "scramble") scramble(s, level);
  else travel(s, level);
  if (s.x >= level.length) enter(s, "finished");
  return s;
}

function travel(s: SimState, level: Level): void {
  const { solids } = level;
  const grounded = supported(s.x, s.y, solids) && s.vy <= 0;

  if (grounded && s.phase === "air") enter(s, "run");
  if (!grounded && s.phase === "run") enter(s, "air");
  if (s.phase === "stumble" && s.phaseTicks > STUMBLE) recover(s, level);
  if (s.phase === "scramble") return;
  if (s.phase === "squeeze" && !overlapsSolid(s.x, s.y, CAT_HEIGHT, solids) && !blockedAhead(s, level)) {
    enter(s, "run");
  }

  s.vx = nextSpeed(s, grounded);
  s.vy = grounded ? 0 : Math.max(-MAX_FALL, s.vy - GRAVITY * DT);

  const across = sweepX(s.x, s.y, height(s.phase), s.vx * DT, solids);
  s.x = across.to;
  if (across.hit) {
    s.vx = 0;
    if (s.phase === "run") enter(s, "stumble");
  }
  const down = sweepY(s.x, s.y, height(s.phase), s.vy * DT, solids);
  s.y = down.to;
  if (down.hit) s.vy = 0;
}

function nextSpeed(s: SimState, grounded: boolean): number {
  switch (s.phase) {
    case "stumble": return towards(s.vx, STUMBLE_SPEED, GROUND_ACCEL * DT);
    case "squeeze": return SQUEEZE_SPEED;
    default: return towards(s.vx, RUN_SPEED, (grounded ? GROUND_ACCEL : AIR_ACCEL) * DT);
  }
}

function blockedAhead(s: SimState, level: Level): boolean {
  return overlapsSolid(s.x + REACH, s.y, CAT_HEIGHT, level.solids);
}

/** After a stumble: run on, squeeze under what is ahead, or climb it. */
function recover(s: SimState, level: Level): void {
  if (!blockedAhead(s, level)) enter(s, "run");
  else if (!overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, level.solids)) enter(s, "squeeze");
  else enter(s, "scramble");
}

/** Climbs until there is room ahead, then steps onto the ledge. */
function scramble(s: SimState, level: Level): void {
  s.vx = 0;
  s.vy = CLIMB_SPEED;
  const up = sweepY(s.x, s.y, CAT_HEIGHT, s.vy * DT, level.solids);
  const top = ledgeTop(s, level);
  s.y = top !== undefined && top <= up.to ? top : up.to;
  if (overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, level.solids)) return;
  s.vy = 0;
  s.vx = CLIMB_OUT_SPEED;
  enter(s, blockedAhead(s, level) ? "squeeze" : "run");
  s.x = sweepX(s.x, s.y, height(s.phase), REACH, level.solids).to;
}

/** The top of the solid the cat is climbing, so that it stops exactly level with it. */
function ledgeTop(s: SimState, level: Level): number | undefined {
  const tops = level.solids
    .filter((o) => overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, [o]))
    .map((o) => o.y + o.h);
  return tops.length ? Math.max(...tops) : undefined;
}
