import { CAT_HEIGHT, overlapsSolid } from "../src/game/collide";
import { FULL_LEAD } from "../src/game/dot";
import { initialState, step } from "../src/game/sim";
import type { Level, Move, Phase, SimState } from "../src/game/types";

/** Made once the cat is at `x`, in this phase, and has been in it for `after` steps. */
export interface Recorded { x: number; move: Move; phase: Phase; after: number }

/** Steps between two decisions, and between two moves: nobody is quicker than that. */
const THINK = 6;
const HANDS = 18;

interface Node { s: SimState; last: number; cue: Recorded | null; parent: Node | null }

/** The level without what is far away, so that a step takes less time. */
function nearby(level: Level) {
  const parts = new Map<number, Level>();
  return (x: number) => {
    const at = Math.floor(x / 5);
    if (!parts.has(at)) parts.set(at, { ...level, solids: level.solids.filter((o) => o.x < at * 5 + 12 && o.x + o.w > at * 5 - 5) });
    return parts.get(at)!;
  };
}

/** What a player could do now. */
function options(s: SimState, level: Level): Move[] {
  switch (s.phase) {
    case "run": return s.pounceRest === 0 ? ["leap", "slip", "pounce"] : ["leap", "slip"];
    case "pounce": return ["leap"];
    case "slip": case "duck": return overlapsSolid(s.x, s.y, CAT_HEIGHT, level.solids) ? [] : ["leap"];
    case "air": return s.vy < 3 ? ["slip"] : [];
    case "wall": return s.phaseTicks < 12 ? [] : s.kicked ? ["claw"] : ["leap", "claw"];
    case "cling": return s.phaseTicks < 18 ? [] : ["leap"];
    case "ride": return ["leap", "slip"];
    default: return [];
  }
}

/**
 * Finds a good run by keeping the `width` most promising ones at every moment.
 * A sprint that is ready soon counts for a little. `perCatch` is how many metres of lead a catch is worth to this player.
 */
export function search(level: Level, perCatch: number, width: number, from = initialState()): Recorded[] {
  const part = nearby(level);
  const value = ({ s }: Node) => s.x + s.vx * 0.15 - s.pounceRest / 80 + perCatch * (s.dot.catches + 0.5 * (1 - s.dot.lead / FULL_LEAD));
  let beam: Node[] = [{ s: from, last: from.tick - HANDS, cue: null, parent: null }];
  for (;;) {
    const best = new Map<string, Node>();
    for (const node of beam) {
      const near = part(node.s.x);
      const moves = node.s.tick - node.last < HANDS ? [] : options(node.s, near);
      for (const move of [null, ...moves]) {
        let { s } = node;
        for (let i = 0; i < THINK; i++) s = step(s, i === 0 && move ? [move] : [], near);
        const next: Node = move
          ? { s, last: node.s.tick, cue: { x: node.s.x, move, phase: node.s.phase, after: node.s.phaseTicks }, parent: node }
          : { s, last: node.last, cue: null, parent: node };
        const key = [s.phase, Math.round(s.x * 3), Math.round(s.y * 3), Math.round(s.vx / 2), s.pounceRest >> 4, perCatch && s.dot.catches, perCatch && s.dot.lead >> 1].join();
        const known = best.get(key);
        if (!known || value(next) > value(known)) best.set(key, next);
      }
    }
    beam = [...best.values()].sort((a, b) => value(b) - value(a)).slice(0, width);
    const done = beam.filter((n) => n.s.phase === "finished");
    if (done.length) {
      const cues: Recorded[] = [];
      for (let n: Node | null = done[0]!; n; n = n.parent) if (n.cue) cues.unshift(n.cue);
      return cues;
    }
    if (beam[0]!.s.tick > 200 * 120) throw new Error(`stuck at ${beam[0]!.s.x}`);
  }
}

const isHeld = (cue: Recorded) => cue.phase === "wall" || cue.phase === "cling";
/** `late` is in metres; on a wall, where the cat hangs still, a metre is a third of a second. */
function isDue(s: SimState, cue: Recorded, late: number): boolean {
  if (isHeld(cue)) return s.phase === cue.phase && s.phaseTicks >= cue.after + Math.max(0, late) * 40;
  if (s.x < cue.x + late || isHeld({ ...cue, phase: s.phase })) return false;
  return cue.phase === "air" ? s.phase === "air" && s.phaseTicks >= cue.after + late * 20 : s.phase !== "air";
}
/** A cue that the cat has run past will not come back. */
const isMissed = (s: SimState, cue: Recorded, late: number) => s.x > cue.x + Math.max(0, late) + 1.5;
const isMistake = (s: SimState) => s.phase === "stumble" || s.phase === "twist";

/** How much earlier and later than recorded each move could be made without spoiling the next ones, in metres. */
export function windows(level: Level, cues: Recorded[]): { cue: Recorded; early: number; late: number }[] {
  const part = nearby(level);
  const states = replay(level, cues).states;
  return cues.filter((cue) => !isHeld(cue)).map((cue) => {
    const i = cues.indexOf(cue);
    const start = states.find((s) => s.x >= cue.x - 1.1 && (i === 0 || s.x > cues[i - 1]!.x || s.phaseTicks > cues[i - 1]!.after))!;
    const works = (shift: number) => {
      let s = start;
      let next = i;
      const until = (cues[i + 1]?.x ?? cue.x + 5) + 5;
      for (let t = 0; t < 600 && s.x < until && s.phase !== "finished"; t++) {
        const now = cues[next];
        const by = next === i ? shift : 0;
        const due = now && isDue(s, now, by);
        if (now && !due && isMissed(s, now, by)) return false;
        s = step(s, due ? [now.move] : [], part(s.x));
        if (due) next++;
        if (isMistake(s)) return false;
      }
      return true;
    };
    let [early, late] = [0, 0];
    while (early < 1 && works(-early - 0.1)) early += 0.1;
    while (late < 1 && works(late + 0.1)) late += 0.1;
    return { cue, early, late };
  });
}

/** The same run, with each move in the middle of the time it works, where a person would aim. */
export function centre(level: Level, cues: Recorded[]): Recorded[] {
  const found = new Map(windows(level, cues).map(({ cue, early, late }) => [cue, (late - early) / 2]));
  return cues.map((cue) => ({ ...cue, x: cue.x + (found.get(cue) ?? 0) }));
}

/**
 * Plays recorded moves. `slack` returns how many metres too early (below 0) or too late each one is
 * made. After a mistake, `again` may look at where the cat is now and decide on new moves.
 */
export function replay(level: Level, cues: Recorded[], slack: () => number = () => 0, again?: (s: SimState) => Recorded[]) {
  const part = nearby(level);
  let s = initialState();
  const states = [s];
  let next = 0;
  let late = slack();
  let lost = false;
  while (s.phase !== "finished") {
    if (s.tick > 200 * 120) throw new Error(`stuck at x=${s.x.toFixed(1)} in ${s.phase}`);
    const cue = cues[next];
    const due = cue !== undefined && isDue(s, cue, late);
    const missed = cue !== undefined && !due && isMissed(s, cue, late);
    if (due || missed) {
      next++;
      late = slack();
    }
    s = step(s, due ? [cue.move] : [], part(s.x));
    states.push(s);
    if (missed || isMistake(s)) lost = true;
    if (lost && again && s.phase === "run") {
      cues = again(s);
      next = 0;
      lost = false;
    }
  }
  const count = (phase: Phase) => states.filter((t, i) => i > 0 && t.phase === phase && states[i - 1]!.phase !== phase).length;
  return { end: s, states, stumbles: count("stumble"), count, seconds: s.tick / 120 };
}
export type Replayed = ReturnType<typeof replay>;
