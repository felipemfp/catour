import { TICKS_PER_SECOND, type Level, type Move, type SimState } from "./types";

const DT = 1 / TICKS_PER_SECOND;
const RUN_SPEED = 6;
const GROUND_ACCEL = 12;

export function initialState(): SimState {
  return { tick: 0, x: 0, y: 0, vx: 0, vy: 0, phase: "run", phaseTicks: 0, facing: 1 };
}

/** Advances the run by one step. Pure: the same inputs always give the same result. */
export function step(state: SimState, _moves: Move[], level: Level): SimState {
  if (state.phase === "finished") return state;
  const s = { ...state, tick: state.tick + 1, phaseTicks: state.phaseTicks + 1 };
  s.vx = Math.min(RUN_SPEED, s.vx + GROUND_ACCEL * DT);
  s.x += s.vx * DT;
  if (s.x >= level.length) {
    s.phase = "finished";
    s.phaseTicks = 0;
  }
  return s;
}
