import { TICKS_PER_SECOND, type SimState } from "../game/types";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export const timeMs = (ticks: number) => Math.round((ticks * 1000) / TICKS_PER_SECOND);

/** Rounds up, as the score does, so that the time on screen adds up to the points. */
export function formatTime(ticks: number): string {
  return (Math.ceil(timeMs(ticks) / 10) / 100).toFixed(2);
}

/** Gives every character a cell of its own, because the digits of the font differ in width. */
function showDigits(target: HTMLElement, text: string): void {
  while (target.children.length > text.length) target.lastElementChild!.remove();
  [...text].forEach((char, i) => {
    const cell = target.children[i] ?? target.appendChild(document.createElement("span"));
    if (cell.textContent === char) return;
    cell.textContent = char;
    cell.className = char === "." ? "point" : "";
  });
}

export class Hud {
  private timer = find("timer");
  private catches = find("catches");

  constructor({ onRestart, onMute, onMuteKey, onPause, onSkip }: Record<"onRestart" | "onMute" | "onMuteKey" | "onPause" | "onSkip", () => void>) {
    this.timer.textContent = "";
    this.connect("restart", "KeyR", onRestart);
    this.connect("mute", "KeyM", onMute, onMuteKey);
    this.connect("pause", "KeyP", onPause);
    this.connect("skip", null, onSkip);
  }

  private connect(id: string, code: string | null, onClick: () => void, onKey = onClick): void {
    const button = find<HTMLButtonElement>(id);
    button.addEventListener("click", () => {
      button.blur(); // so that a later key press does not press it again
      onClick();
    });
    if (code) window.addEventListener("keydown", (event) => {
      if (event.code === code && !event.repeat && !event.ctrlKey && !event.metaKey) onKey();
    });
  }

  update({ tick, dot }: SimState): void {
    showDigits(this.timer, formatTime(tick));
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
