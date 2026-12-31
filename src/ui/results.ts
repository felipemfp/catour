import type { Ranked, Submission } from "../net/leaderboard";
import { pointsNeeded, type Entry } from "../shared/leaderboard";

export interface Api {
  fetch(): Promise<Entry[] | null>;
  submit(run: Submission): Promise<Ranked | "refused" | "failed">;
}
/** `survival`: a chase, where a point is a hundredth of a second. */
export interface FinishedRun { runId: string; timeMs: number; catches: number; score: number; survival?: boolean }
export interface ResultsView {
  phase: "loading" | "list" | "entering" | "saving" | "failed";
  /** Null while unknown. */
  scores: Entry[] | null;
  /** The player's own line in the list, or -1. */
  mine: number;
  message: string;
}

export const inSeconds = (points: number) => `${(points / 100).toFixed(2)} s`;

const missing = (scores: Entry[], { score, survival }: FinishedRun) => {
  const needed = pointsNeeded(scores, score);
  if (survival) return `${inSeconds(needed)} more for the top 5`;
  return `${needed} more ${needed === 1 ? "point" : "points"} for the top 5`;
};

/** What happens after a run: load the list, maybe ask for initials, save. Knows nothing about the page. */
export class Results {
  view: ResultsView = { phase: "loading", scores: null, mine: -1, message: "" };
  private run: FinishedRun | null = null;

  constructor(private api: Api, private onChange: () => void) {}

  /** Until a run is saved, skipped or known to be too low, a restart would lose it. */
  get busy(): boolean {
    return this.run !== null && this.view.phase !== "list";
  }

  async start(run: FinishedRun): Promise<void> {
    this.run = run;
    this.show({ phase: "loading", scores: null, mine: -1, message: "Loading the leaderboard" });
    const scores = await this.api.fetch();
    if (!scores) this.show({ phase: "list", message: "The leaderboard is unavailable" });
    else if (pointsNeeded(scores, run.score) > 0) this.show({ phase: "list", scores, message: missing(scores, run) });
    else this.show({ phase: "entering", scores, message: "Top 5! Enter your initials" });
  }

  async save(initials: string): Promise<void> {
    const { run } = this;
    if (!run || (this.view.phase !== "entering" && this.view.phase !== "failed")) return;
    this.show({ phase: "saving", message: "Saving" });
    const { runId, timeMs, catches, score } = run;
    const result = await this.api.submit({ runId, initials, timeMs, catches });
    if (result === "failed") this.show({ phase: "failed", message: "Could not save. Check your connection" });
    else if (result === "refused") this.show({ phase: "list", message: "The leaderboard did not accept this run" });
    else if (!result.qualified) {
      this.show({ phase: "list", scores: result.scores, message: `Someone just beat you to it. ${missing(result.scores, run)}` });
    } else {
      // Of equal runs, the latest is the lowest.
      const mine = result.scores.findLastIndex((e) => e.initials === initials && e.score === score && e.timeMs === timeMs);
      this.show({ phase: "list", scores: result.scores, mine, message: "You made the top 5!" });
    }
  }

  skip(): void {
    if (this.view.phase === "entering" || this.view.phase === "failed") this.show({ phase: "list", message: "" });
  }

  private show(change: Partial<ResultsView>): void {
    this.view = { ...this.view, ...change };
    this.onChange();
  }
}
