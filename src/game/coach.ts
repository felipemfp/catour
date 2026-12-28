import type { Move, Phase, SimState } from "./types";

/** Time stops here until the player makes the move. */
export interface Lesson {
  move: Move;
  title: string;
  /** Waits once the cat is at this x, in this phase, and has been in it for `after` steps. */
  at: number;
  phase: Phase;
  after?: number;
  /** Waits until the dot is this many metres ahead. */
  dotAt?: number;
}

/** Said while the game runs on. */
export interface Tip { from: number; to: number; text: string }

/**
 * Before a lesson, moves are ignored for this many metres. Whatever was pressed before, the cat
 * then arrives on the ground and at running speed, so that doing what the lesson says works.
 */
const CALM = 14;

/** Leads through the lessons in order. */
export class Coach {
  private next = 0;
  /** The cat is still busy with the move of the last lesson. */
  private busy = false;

  constructor(private lessons: readonly Lesson[]) {}

  /** The lesson that time stands still for, if any. */
  waiting(s: SimState): Lesson | null {
    const lesson = this.lessons[this.next];
    if (!lesson || s.x < lesson.at || s.phase !== lesson.phase || s.phaseTicks < (lesson.after ?? 0)) return null;
    if (lesson.dotAt === undefined) return lesson;
    // Too near is too late to leap: the dot gets away, and comes back.
    return s.dot.lead <= lesson.dotAt && s.dot.lead > lesson.dotAt - 0.1 ? lesson : null;
  }

  /** The moves that count now, or null if time stands still and the right one is missing. */
  filter(s: SimState, moves: Move[]): Move[] | null {
    const lesson = this.waiting(s);
    if (lesson) {
      if (!moves.includes(lesson.move)) return null;
      this.next++;
      this.busy = true;
      return [lesson.move];
    }
    if (s.phase === "run") this.busy = false;
    if (this.busy) return [];
    const ahead = this.lessons[this.next];
    if (ahead && s.x > ahead.at - CALM) return [];
    return moves;
  }
}
