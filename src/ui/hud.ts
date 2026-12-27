import { TICKS_PER_SECOND, type SimState } from "../game/types";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export const timeMs = (ticks: number) => Math.round((ticks * 1000) / TICKS_PER_SECOND);

/** Rounds up, as the score does, so that the time on screen adds up to the points. */
export function formatTime(ticks: number): string {
  return (Math.ceil(timeMs(ticks) / 10) / 100).toFixed(2);
}

export class Hud {
  private timer = find("timer");
  private catches = find("catches");

  constructor(onRestart: () => void) {
    const button = find<HTMLButtonElement>("restart");
    button.addEventListener("click", () => {
      button.blur(); // so that a later key press does not press it again
      onRestart();
    });
    window.addEventListener("keydown", (event) => {
      if (event.code === "KeyR" && !event.repeat && !event.ctrlKey && !event.metaKey) onRestart();
    });
  }

  update({ tick, dot }: SimState): void {
    this.timer.textContent = formatTime(tick);
    this.catches.textContent = String(dot.catches);
  }

  showRun(run: number): void {
    find("run").textContent = `Run ${run}`;
  }
}
