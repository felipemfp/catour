import { TICKS_PER_SECOND } from "../game/types";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Stops a tap meant for the game from restarting the moment the finish screen appears. */
const FINISH_GUARD_MS = 400;

export function formatTime(ticks: number): string {
  return (Math.floor((ticks * 100) / TICKS_PER_SECOND) / 100).toFixed(2);
}

export class Hud {
  private timer = find("timer");
  private finish = find("finish");
  private shownAt = 0;

  constructor(onRestart: () => void) {
    const button = find<HTMLButtonElement>("restart");
    button.addEventListener("click", () => {
      button.blur(); // so that a later key press does not press it again
      onRestart();
    });
    this.finish.addEventListener("click", () => {
      if (performance.now() - this.shownAt > FINISH_GUARD_MS) onRestart();
    });
    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyR" && !event.repeat && !event.ctrlKey && !event.metaKey) onRestart();
    });
  }

  showTime(ticks: number): void {
    this.timer.textContent = formatTime(ticks);
  }

  showRun(run: number): void {
    find("run").textContent = `Run ${run}`;
    this.finish.hidden = true;
  }

  showFinish(ticks: number, run: number): void {
    find("finish-time").textContent = `${formatTime(ticks)} s`;
    find("finish-runs").textContent = run === 1 ? "1 run this session" : `${run} runs this session`;
    this.finish.hidden = false;
    this.shownAt = performance.now();
  }
}
