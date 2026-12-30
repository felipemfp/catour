/** Canvas pixels per CSS pixel, at most. Phones have up to 3, but that is over twice the work of 2 and hard to tell apart. */
const STEPS = [2, 1.5, 1] as const;
/** A frame that took longer missed its turn on a 60 Hz screen, where they come every 16.7 ms. */
const LATE_MS = 24;
/** This share of late frames is seen as stutter. */
const TOO_MANY = 0.08;
const WINDOW_MS = 1000;
/** So many bad seconds in a row, or loading something would be enough. */
const PATIENCE = 2;
/** Fewer pixels must make frames at least this much faster in the end. */
const WORTH_IT = 0.85;
/** One hiccup says little about the machine, however long it was. */
const LONGEST_MS = 100;

/**
 * Lowers the sharpness of the picture on a machine that cannot draw so many pixels in time, such as a laptop with
 * a big sharp screen and a weak graphics chip. If even the fewest pixels do not help, something else holds the frames
 * back, such as a battery saver, and the picture gets its sharpness back.
 */
export class Sharpness {
  private step = 0;
  private settled = false;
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
    if (this.settled) return;
    if (this.last !== null) {
      const gap = Math.min(LONGEST_MS, now - this.last);
      this.frames++;
      this.total += gap;
      if (gap > LATE_MS) this.late++;
    }
    this.last = now;
    if (this.total >= WINDOW_MS) this.judge();
  }

  /** The time until the next frame is not counted. */
  pause(): void {
    this.last = null;
  }

  private judge(): void {
    const average = this.total / this.frames;
    this.bad = this.late / this.frames >= TOO_MANY ? this.bad + 1 : 0;
    this.frames = this.late = this.total = 0;
    if (this.bad < PATIENCE) return;
    this.bad = 0;
    if (this.step === 0) this.before = average;
    if (this.step < STEPS.length - 1) this.step++;
    else {
      this.settled = true;
      if (average > this.before * WORTH_IT) this.step = 0;
    }
  }
}
