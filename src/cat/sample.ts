import type { Phase, SimState } from "../game/types";

const SPEED: Partial<Record<Phase, number>> = {
  run: 6, air: 6, slip: 5, pounce: 11, brake: 3, stumble: 1.5, squeeze: 1.2,
};

/** A believable state some steps after entering a phase, for the viewer and the tests. */
export function sampleState(phase: Phase, ticks: number, base: SimState): SimState {
  const vx = SPEED[phase] ?? 0;
  const climb = phase === "scramble" ? 2.5 : 0;
  return {
    ...base, phase, phaseTicks: ticks, tick: base.tick + ticks, vx,
    vy: phase === "air" ? 8.5 - (28 * ticks) / 120 : 0,
    x: base.x + (vx * ticks) / 120, y: base.y + (climb * ticks) / 120,
  };
}
