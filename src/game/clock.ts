import { TICKS_PER_SECOND } from "./types";

/** A frame longer than this slows the game down instead of making the cat jump ahead. */
const LONGEST_FRAME_MS = 100;

/** Turns animation-frame timestamps into a target step number, leaving out paused time. */
export class RunClock {
  private elapsedMs = 0;
  private last: number | null = null;

  /** Returns how many steps the run should have done by `now`. */
  frame(now: number): number {
    if (this.last !== null) {
      this.elapsedMs += Math.min(LONGEST_FRAME_MS, Math.max(0, now - this.last));
    }
    this.last = now;
    // Derived from the total: adding up leftover fractions drifts at 144 fps.
    return Math.floor(this.exactTick + 1e-6);
  }

  /** Includes the fraction of a step, for smooth drawing between steps. */
  get exactTick(): number {
    return (this.elapsedMs * TICKS_PER_SECOND) / 1000;
  }

  /** Time stands still at this step, and goes on from there. */
  holdAt(tick: number): void {
    this.elapsedMs = (tick * 1000) / TICKS_PER_SECOND;
  }

  /** The time until the next `frame` call is not counted. */
  pause(): void {
    this.last = null;
  }
}
