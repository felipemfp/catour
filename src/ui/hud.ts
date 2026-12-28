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

  constructor(onRestart: () => void, onMute: () => void, onMuteKey: () => void) {
    this.connect("restart", "KeyR", onRestart);
    this.connect("mute", "KeyM", onMute, onMuteKey);
  }

  private connect(id: string, code: string, onClick: () => void, onKey = onClick): void {
    const button = find<HTMLButtonElement>(id);
    button.addEventListener("click", () => {
      button.blur(); // so that a later key press does not press it again
      onClick();
    });
    window.addEventListener("keydown", (event) => {
      if (event.code === code && !event.repeat && !event.ctrlKey && !event.metaKey) onKey();
    });
  }

  update({ tick, dot }: SimState): void {
    this.timer.textContent = formatTime(tick);
    const catches = String(dot.catches);
    if (this.catches.textContent !== catches) this.catches.textContent = catches;
  }

  showMuted(muted: boolean): void {
    find("mute").setAttribute("aria-pressed", String(muted));
  }

  showRun(run: number): void {
    find("run").textContent = `Run ${run}`;
  }
}
