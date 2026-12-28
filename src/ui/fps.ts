/** A 60 Hz screen shows a frame every 16.7 ms; some browsers round that up to 17. */
const SMOOTH_MS = 17;
/** Times are counted in steps of a tenth of a millisecond, so that a long run needs no more memory. */
const PER_MS = 10;
const LONGEST_MS = 1000;

/** Counts how long frames take: from one to the next, and the part the game itself needs. */
export class FrameMeter {
  private gaps = new Uint32Array(LONGEST_MS * PER_MS + 1);
  private work = new Uint32Array(LONGEST_MS * PER_MS + 1);
  private frames = 0;
  private total = 0;
  private slowest = 0;
  private last: number | null = null;

  /** `now` is when the frame began, `work` how long the game took to make it, in milliseconds. */
  frame(now: number, work: number): void {
    if (this.last !== null) {
      const gap = now - this.last;
      this.frames++;
      this.total += gap;
      this.slowest = Math.max(this.slowest, gap);
      count(this.gaps, gap);
      count(this.work, work);
    }
    this.last = now;
  }

  /** The time until the next frame is not counted. */
  pause(): void {
    this.last = null;
  }

  summary() {
    const smooth = this.gaps.subarray(0, SMOOTH_MS * PER_MS + 1).reduce((sum, n) => sum + n, 0);
    return {
      frames: this.frames,
      fps: this.frames ? Math.round((1000 * this.frames) / this.total) : 0,
      /** Percentage of frames in time. Rounded down, so that a miss never looks like a pass. */
      smooth: this.frames ? Math.floor((1000 * smooth) / this.frames) / 10 : 0,
      p95: this.within(this.gaps),
      slowest: Math.round(this.slowest * PER_MS) / PER_MS,
      work: this.within(this.work),
    };
  }

  /** The time that 95% of the frames stay within. */
  private within(counts: Uint32Array): number {
    let left = Math.ceil(this.frames * 0.95);
    if (!left) return 0;
    return counts.findIndex((n) => (left -= n) <= 0) / PER_MS;
  }
}

function count(counts: Uint32Array, ms: number): void {
  counts[Math.min(counts.length - 1, Math.max(0, Math.round(ms * PER_MS)))]!++;
}

/** The numbers on screen, for `?fps`. They belong to one run and stay after its finish. */
export class FpsReadout {
  private meter = new FrameMeter();
  private line = document.createElement("div");
  private shownAt = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.line.id = "fps";
    document.body.append(this.line);
  }

  restart(): void {
    this.meter = new FrameMeter();
    this.shownAt = 0;
  }

  pause(): void {
    this.meter.pause();
  }

  frame(now: number, work: number, finished: boolean): void {
    this.meter.frame(now, work);
    // Writing on every frame would slow down what is being measured.
    if (!finished && now - this.shownAt < 500) return;
    this.shownAt = now;
    const { frames, fps, smooth, p95, slowest, work: own } = this.meter.summary();
    this.line.textContent =
      `${fps} fps · ${smooth}% within 17 ms · 95th ${p95} ms · slowest ${slowest} ms · ` +
      `game ${own} ms · ${frames} frames · ${this.canvas.width}×${this.canvas.height}`;
  }
}
