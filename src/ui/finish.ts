import type { SimState } from "../game/types";
import { score } from "../shared/score";
import { formatTime, timeMs } from "./hud";

const find = (id: string) => document.getElementById(id)!;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Stops a tap meant for the game from restarting the moment the finish screen appears. */
const GUARD_MS = 400;

/** What the finish screen says about a run. */
export function summary({ tick, dot }: SimState, run: number) {
  return {
    points: `${score(timeMs(tick), dot.catches)} points`,
    time: `${formatTime(tick)} s`,
    catches: count(dot.catches, "catch", "catches"),
    runs: `${count(run, "run", "runs")} this session`,
  };
}

export class FinishScreen {
  private root = find("finish");
  private shownAt = 0;

  constructor(onRestart: () => void) {
    this.root.addEventListener("click", () => {
      if (performance.now() - this.shownAt > GUARD_MS) onRestart();
    });
  }

  show(state: SimState, run: number): void {
    const { points, time, catches, runs } = summary(state, run);
    find("finish-score").textContent = points;
    find("finish-time").textContent = time;
    find("finish-catches").textContent = catches;
    find("finish-runs").textContent = runs;
    this.root.hidden = false;
    this.shownAt = performance.now();
  }

  hide(): void {
    this.root.hidden = true;
  }
}
