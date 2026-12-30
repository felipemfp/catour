/** Canvas pixels per CSS pixel, at most. Phones have up to 3, but that is over twice the work of 2 and hard to tell apart. */
const STEPS = [2, 1.5, 1] as const;
/** A frame that took longer missed its turn on a 60 Hz screen, where they come every 16.7 ms. */
const LATE_MS = 24;
/** This share of late frames is seen as stutter. */
const TOO_MANY = 0.08;
const WINDOW_MS = 1000;
/** So many bad seconds in a row before the first step down, or loading something would be enough; then fewer. */
const PATIENCE = [3, 2, 2] as const;
/** With so many late frames at the fewest pixels, and frames hardly faster than before, something else holds them back. */
const HELD_BACK = 0.9;
const HARDLY_FASTER = 0.85;
/** Once so few are late, whatever held them back is gone. */
const LET_GO = 0.5;
/** One hiccup says little about the machine, however long it was. */
const LONGEST_MS = 100;

/**
 * Lowers the sharpness of the picture on a machine that cannot draw so many pixels in time, such as a laptop with
 * a big sharp screen and a weak graphics chip. It never goes back up by itself, or it would go up and down forever.
 * The exception is a battery saver, which makes every frame late: no number of pixels helps, so the picture gets
 * its sharpness back.
 */
export class Sharpness {
  private step = 0;
  /** Something other than the pixels makes every frame late. */
  private heldBack = false;
  private last: number | null = null;
  private frames = 0;
  private late = 0;
  private total = 0;
  private bad = 0;
  /** How long a frame took on average before the first step down. */
  private before = 0;

  get most(): number {
    return STEPS[this.step]!;
  }

  /** `now` is when the frame began, in milliseconds. */
  frame(now: number): void {
    if (this.last !== null) {
      const gap = Math.min(LONGEST_MS, now - this.last);
      this.frames++;
      this.total += gap;
      if (gap > LATE_MS) this.late++;
    }
    this.last = now;
    if (this.total >= WINDOW_MS) this.judge();
  }

  /** The time until the next frame is not counted, and bad seconds before it are forgotten. */
  pause(): void {
    this.last = null;
    this.frames = this.late = this.total = this.bad = 0;
  }

  private judge(): void {
    const average = this.total / this.frames;
    const late = this.late / this.frames;
    this.frames = this.late = this.total = 0;
    if (this.heldBack && late < LET_GO) this.heldBack = false;
    this.bad = late >= TOO_MANY && !this.heldBack ? this.bad + 1 : 0;
    if (this.bad < PATIENCE[this.step]!) return;
    this.bad = 0;
    if (this.step === 0) this.before = average;
    if (this.step < STEPS.length - 1) this.step++;
    else if (late >= HELD_BACK && average > this.before * HARDLY_FASTER) {
      this.heldBack = true;
      this.step = 0;
    }
  }
}
