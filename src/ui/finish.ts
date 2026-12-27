import { TICKS_PER_SECOND, type SimState } from "../game/types";
import { score } from "../shared/score";
import { formatTime } from "./hud";

const find = (id: string) => document.getElementById(id)!;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Stops a tap meant for the game from restarting the moment the finish screen appears. */
const GUARD_MS = 400;

export const timeMs = (ticks: number) => Math.round((ticks * 1000) / TICKS_PER_SECOND);

export class FinishScreen {
  private root = find("finish");
  private shownAt = 0;

  constructor(onRestart: () => void) {
    this.root.addEventListener("click", () => {
      if (performance.now() - this.shownAt > GUARD_MS) onRestart();
    });
  }

  show({ tick, dot }: SimState, run: number): void {
    find("finish-score").textContent = `${score(timeMs(tick), dot.catches)} points`;
    find("finish-time").textContent = `${formatTime(tick)} s`;
    find("finish-catches").textContent = count(dot.catches, "catch", "catches");
    find("finish-runs").textContent = `${count(run, "run", "runs")} this session`;
    this.root.hidden = false;
    this.shownAt = performance.now();
  }

  hide(): void {
    this.root.hidden = true;
  }
}
