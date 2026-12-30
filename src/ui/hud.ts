import { secondsAt } from "../game/pace";
import { TICKS_PER_SECOND, type SimState } from "../game/types";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Below this many metres the dog's distance looks alarming. */
const NEAR = 2.5;

/** How long a run has lasted, in milliseconds. A chase gets faster, so there the steps are not the time. */
export const timeMs = ({ tick, dog }: Pick<SimState, "tick" | "dog">) =>
  Math.round(dog ? secondsAt(tick) * 1000 : (tick * 1000) / TICKS_PER_SECOND);

/** Rounds as the score does, so that the time on screen adds up to the points: up, but in a chase down. */
export function formatTime(state: Pick<SimState, "tick" | "dog">): string {
  const round = state.dog ? Math.floor : Math.ceil;
  return (round(timeMs(state) / 10) / 100).toFixed(2);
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
  private dog = find("dog");
  private gap = find("gap");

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

  update(state: SimState): void {
    showDigits(this.timer, formatTime(state));
    if (state.dog) return this.showDog(state.dog.gap);
    const catches = String(state.dot.catches);
    if (this.catches.textContent !== catches) this.catches.textContent = catches;
  }

  /** Rounded up: 0.0 is only for a cat that was caught. */
  private showDog(gap: number): void {
    const shown = (Math.ceil(gap * 10) / 10).toFixed(1);
    if (this.gap.textContent === shown) return;
    showDigits(this.gap, shown);
    this.dog.classList.toggle("near", Number(shown) < NEAR);
  }

  showMuted(muted: boolean): void {
    find("mute").setAttribute("aria-pressed", String(muted));
  }

  showRun(run: number): void {
    find("run").textContent = `Run ${run}`;
  }
}
