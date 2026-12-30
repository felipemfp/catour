import type { SimState } from "../game/types";
import { timeMs } from "./hud";

/** Times are counted in steps of a tenth of a millisecond, so that a long run needs no more memory. */
const PER_MS = 10;
const LONGEST_MS = 1000;
/** A frame that took so many times as long as usual missed its turn. Below that it is only an inexact clock. */
const MISSED = 1.5;
/** A frame that took longer is a freeze. The clock of the run does not count more of it either. */
const FREEZE_MS = 100;
/** So many freezes are told one by one. */
const TOLD = 4;

/** A moment without new pictures. `from` and `to` are on the clock of the browser, `at` is the time of the run on the screen. */
export interface Freeze {
  from: number;
  to: number;
  at: number;
  /** Where the cat was, in metres. */
  x: number;
  /** How much of it the game itself needed, in milliseconds. */
  game: number;
}
/** A time in which the browser was busy with the page: the game, or its own work for it. Not one in which it waited. */
interface Busy { startTime: number; duration: number }

/** Counts how long frames take: from one to the next, and the part the game itself needs. */
export class FrameMeter {
  private gaps = new Uint32Array(LONGEST_MS * PER_MS + 1);
  private work = new Uint32Array(LONGEST_MS * PER_MS + 1);
  private frames = 0;
  private total = 0;
  private slowest = 0;
  private freezes: Freeze[] = [];
  private last: { now: number; work: number; at: number; x: number } | null = null;

  /** `now` is when the frame began, `work` how long the game took to make it, in milliseconds. */
  frame(now: number, work: number, state: Pick<SimState, "tick" | "x" | "dog">): void {
    if (this.last !== null) {
      const { now: from, work: game, at, x } = this.last;
      const gap = now - from;
      if (gap > FREEZE_MS) this.freezes.push({ from, to: now, at, x, game });
      this.frames++;
      this.total += gap;
      this.slowest = Math.max(this.slowest, gap);
      count(this.gaps, gap);
      count(this.work, work);
    }
    this.last = { now, work, at: timeMs(state) / 1000, x: state.x };
  }

  /** The time until the next frame is not counted. */
  pause(): void {
    this.last = null;
  }

  summary() {
    // Not the middle: on a slow machine most frames can be late.
    const usual = this.within(this.gaps, 0.25);
    const late = this.gaps.subarray(Math.floor(usual * MISSED * PER_MS) + 1).reduce((sum, n) => sum + n, 0);
    return {
      frames: this.frames,
      fps: this.frames ? Math.round((1000 * this.frames) / this.total) : 0,
      /** Percentage of frames that missed their turn. Rounded up, so that a few never look like none. */
      late: this.frames ? Math.ceil((1000 * late) / this.frames) / 10 : 0,
      p95: this.within(this.gaps, 0.95),
      slowest: Math.round(this.slowest * PER_MS) / PER_MS,
      work: this.within(this.work, 0.95),
      freezes: this.freezes,
    };
  }

  /** The time that this share of the frames stays within. */
  private within(counts: Uint32Array, share: number): number {
    let left = Math.ceil(this.frames * share);
    if (!left) return 0;
    return counts.findIndex((n) => (left -= n) <= 0) / PER_MS;
  }
}

function count(counts: Uint32Array, ms: number): void {
  counts[Math.min(counts.length - 1, Math.max(0, Math.round(ms * PER_MS)))]!++;
}

/**
 * The freezes in words. A long time in `game` means our own code. If only `page` is long, the browser was busy with the
 * page, as with clearing memory. If neither is, it waited for the graphics or for another program. `page` misses what
 * took less than 50 ms. `busy` is null where the browser does not tell.
 */
export function tellFreezes(freezes: Freeze[], busy: Busy[] | null): string {
  if (!freezes.length) return "no freezes";
  const longest = [...freezes].sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, TOLD);
  const told = freezes.filter((o) => longest.includes(o)).map(({ from, to, at, x, game }) => {
    const page = busy?.reduce((sum, o) => sum + Math.max(0, Math.min(to, o.startTime + o.duration) - Math.max(from, o.startTime)), 0);
    const parts = `game ${Math.round(game)}${page === undefined ? "" : `, page ${Math.round(page)}`}`;
    return `${at.toFixed(1)} s, ${Math.round(x)} m: ${Math.round(to - from)} ms (${parts})`;
  });
  const many = `${freezes.length} ${freezes.length === 1 ? "freeze" : "freezes"}`;
  return `${many}${freezes.length > TOLD ? ", the longest" : ""}: ${told.join(" · ")}`;
}

/** The numbers on screen, for `?fps`. They belong to one run and stay after its finish. */
export class FpsReadout {
  private meter = new FrameMeter();
  private root = document.createElement("div");
  private freezes = document.createElement("div");
  private line = document.createElement("div");
  private shownAt = 0;
  private finished = false;
  private busy: Busy[] | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.root.id = "fps";
    this.root.append(this.freezes, this.line);
    document.body.append(this.root);
    // Chrome and Edge tell which tasks took more than 50 ms, but only afterwards. Their newer "long-animation-frame"
    // is no use here: it also counts the time in which they only wait for the graphics.
    const type = "longtask";
    if (!globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type)) return;
    this.busy = [];
    new PerformanceObserver((list) => {
      this.busy!.push(...list.getEntries());
      if (this.finished) this.show(); // or the next frames do it
    }).observe({ type });
  }

  restart(): void {
    this.meter = new FrameMeter();
    this.shownAt = 0;
    this.finished = false;
    if (this.busy) this.busy = [];
  }

  pause(): void {
    this.meter.pause();
  }

  frame(now: number, work: number, state: Pick<SimState, "tick" | "x" | "dog">, finished: boolean): void {
    this.meter.frame(now, work, state);
    this.finished = finished;
    // Writing on every frame would slow down what is being measured.
    if (!finished && now - this.shownAt < 500) return;
    this.shownAt = now;
    this.show();
  }

  private show(): void {
    const { frames, fps, late, p95, slowest, work, freezes } = this.meter.summary();
    if (!frames) return;
    this.freezes.textContent = tellFreezes(freezes, this.busy);
    this.line.textContent =
      `${fps} fps · ${late}% late · 95th ${p95} ms · slowest ${slowest} ms · ` +
      `game ${work} ms · ${frames} frames · ${this.canvas.width}×${this.canvas.height}`;
  }
}
