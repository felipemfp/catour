import type { SimState } from "../game/types";
import { fetchScores, newRunId, submitRun } from "../net/leaderboard";
import { rulesOf } from "../shared/levels";
import { score, scoreOf } from "../shared/score";
import { recall, remember } from "../storage";
import { formatTime, timeMs } from "./hud";
import { Initials } from "./initials";
import { usesTouch } from "./moves";
import { inSeconds, Results } from "./results";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Stops a tap or key meant for the game from acting on a screen that has only just appeared. */
const GUARD_MS = 400;
const LAST_INITIALS = "catour.initials";

/** What the finish screen says about a run. */
export function summary(state: SimState, run: number) {
  const { dot } = state;
  return {
    points: `${score(timeMs(state), dot.catches)} points`,
    time: `${formatTime(state)} s`,
    catches: count(dot.catches, "catch", "catches"),
    runs: `${count(run, "run", "runs")} this session`,
  };
}

export class FinishScreen {
  private root = find("finish");
  private next = find<HTMLButtonElement>("finish-next");
  private saveButton = find<HTMLButtonElement>("initials-save");
  private results: Results;
  private initials = new Initials();
  private changedAt = 0;
  private shownPhase = "";

  /** The level of the run on the screen. */
  private levelId = "";
  /** It was a chase, where only the time counts. */
  private survival = false;

  /** `onRestart` also comes from a tap anywhere beside the buttons. */
  constructor(onRestart: () => void, private onNext: () => void, onMenu: () => void) {
    this.results = new Results(
      { fetch: () => fetchScores(this.levelId), submit: (run) => submitRun(this.levelId, run) },
      () => this.render(),
    );
    if (usesTouch()) for (const key of this.root.querySelectorAll("kbd")) key.hidden = true;
    this.root.addEventListener("click", onRestart); // the "Run again" button is part of it
    this.next.addEventListener("click", (event) => {
      event.stopPropagation(); // or the tap would start the new level over at once
      onNext();
    });
    find("finish-menu").addEventListener("click", onMenu);

    const panel = find("initials");
    // A clicked button must not take the focus, or Enter would press it again instead of saving.
    panel.addEventListener("mousedown", (event) => event.preventDefault());
    panel.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("button");
      if (!button || this.tooSoon()) return;
      if (button.dataset.letter) this.edit(() => this.initials.add(button.dataset.letter!));
      else if (button.id === "initials-erase") this.edit(() => this.initials.erase());
      else if (button.id === "initials-save") this.save();
      else if (button.id === "initials-skip") this.results.skip();
    });
    const letters = find("letters");
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = button.dataset.letter = letter;
      letters.append(button);
    }
    window.addEventListener("keydown", (event) => this.onKey(event));
  }

  /** While true, the game must not restart. */
  get busy(): boolean {
    return this.results.busy || (!this.root.hidden && this.tooSoon());
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** While true, letter keys belong to the initials. */
  get typing(): boolean {
    return !this.root.hidden && this.results.view.phase === "entering";
  }

  /** `next` is what the button for going on says; without it there is none. */
  show(state: SimState, run: number, levelId: string, levelName: string, next: string | null): void {
    this.levelId = levelId;
    const rules = rulesOf(levelId)!;
    this.survival = rules.survival === true;
    const { points, time, catches, runs } = summary(state, run);
    find("finish-score").textContent = this.survival ? `Caught after ${time}` : points;
    find("finish-details").hidden = this.survival;
    find("finish-time").textContent = time;
    find("finish-catches").textContent = catches;
    find("finish-runs").textContent = `${levelName} · ${runs}`;
    this.next.hidden = next === null;
    this.next.querySelector("span")!.textContent = next;
    this.root.hidden = false;
    this.initials = new Initials(recall(LAST_INITIALS) ?? "");
    this.changedAt = performance.now();
    const ms = timeMs(state);
    const { catches: caught } = state.dot;
    void this.results.start({
      runId: newRunId(), timeMs: ms, catches: caught, score: scoreOf(rules, ms, caught), survival: this.survival,
    });
  }

  hide(): void {
    this.root.hidden = true;
  }

  private tooSoon(): boolean {
    return performance.now() - this.changedAt < GUARD_MS;
  }

  private onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (this.isOpen && !this.busy && !this.next.hidden && event.code === "KeyN") return this.onNext();
    if (!this.results.busy || this.tooSoon()) return;
    if (event.key === "Backspace") this.edit(() => this.initials.erase());
    else if (event.key === "Escape") this.results.skip();
    else if (event.key === "Enter") {
      // A button reached with Tab does its own thing.
      if (document.activeElement?.matches("button:focus-visible")) return;
      event.preventDefault();
      this.save();
    } else this.edit(() => this.initials.add(event.key));
  }

  /** Once sent, the initials stay as they are: the first attempt may have arrived. */
  private edit(change: () => void): void {
    if (this.results.view.phase !== "entering") return;
    change();
    this.render();
  }

  private save(): void {
    if (!this.initials.complete) return;
    remember(LAST_INITIALS, this.initials.value);
    void this.results.save(this.initials.value);
  }

  private render(): void {
    const { phase, scores, mine, message } = this.results.view;
    if (phase !== this.shownPhase) this.changedAt = performance.now();
    this.shownPhase = phase;
    this.root.dataset.phase = phase;
    find("finish-message").textContent = message;

    const { value, complete } = this.initials;
    [...find("initials-slots").children].forEach((slot, i) => (slot.textContent = value[i] ?? ""));
    find("initials-slots").ariaLabel = `Initials: ${value || "none yet"}`;
    this.saveButton.disabled = !complete || phase === "saving";
    this.saveButton.textContent = phase === "failed" ? "Try again" : "Save";
    find("letters").inert = phase !== "entering";
    find<HTMLButtonElement>("initials-erase").disabled = phase !== "entering";
    find<HTMLButtonElement>("initials-skip").disabled = phase === "saving";

    find("scores").replaceChildren(
      ...(scores ?? []).map((entry, i) => {
        const row = document.createElement("li");
        row.className = i === mine ? "mine" : "";
        for (const text of [`${i + 1}`, entry.initials, this.survival ? inSeconds(entry.score) : `${entry.score}`]) {
          const cell = document.createElement("span");
          cell.textContent = text;
          row.append(cell);
        }
        return row;
      }),
    );
  }
}
