import { height, overlapsSolid } from "../src/game/collide";
import { initialState, step } from "../src/game/sim";
import type { Level, Move, Phase, SimState, Solid } from "../src/game/types";

/** Make `move` once the cat reaches `x` and, if given, is in `phase`. */
export interface Cue { x: number; move: Move; phase?: Phase }
export interface Run { end: SimState; phases: Phase[]; states: SimState[] }

export function level(length: number, ...solids: Solid[]): Level {
  return { id: "test", length, solids, dotRoute: [] };
}

/** Plays a whole level. Throws if the cat gets stuck or ends a step inside a solid. */
export function play(lvl: Level, cues: Cue[] = [], maxSeconds = 120): Run {
  let state = initialState();
  let next = 0;
  const phases: Phase[] = [state.phase];
  const states = [state];
  while (state.phase !== "finished") {
    if (state.tick > maxSeconds * 120) {
      throw new Error(`stuck at x=${state.x.toFixed(2)} y=${state.y.toFixed(2)} in ${state.phase}`);
    }
    const moves: Move[] = [];
    const cue = cues[next];
    if (cue && state.x >= cue.x && (!cue.phase || cue.phase === state.phase)) {
      moves.push(cue.move);
      next++;
    }
    state = step(state, moves, lvl);
    states.push(state);
    if (state.phase !== phases.at(-1)) phases.push(state.phase);
    if (state.y < 0 || overlapsSolid(state.x, state.y, height(state.phase), lvl.solids)) {
      throw new Error(`inside a solid at x=${state.x} y=${state.y} in ${state.phase}`);
    }
  }
  if (next < cues.length) throw new Error(`cue ${next} (${cues[next]!.move}) was never used`);
  return { end: state, phases, states };
}
