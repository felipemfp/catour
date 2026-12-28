import type { Lesson, Tip } from "../game/coach";
import type { Move } from "../game/types";
import { control, MOVES, usesTouch } from "./moves";

/** Shows what the training says: a lesson that waits for a move, or a tip while the cat runs. */
export class LessonCard {
  private root = document.getElementById("lesson")!;
  private title = document.getElementById("lesson-title")!;
  private how = document.getElementById("lesson-how")!;
  private wrong = document.getElementById("lesson-wrong")!;
  private shown: Lesson | Tip | null = null;

  show(what: Lesson | Tip | null): void {
    if (what === this.shown) return;
    this.shown = what;
    this.root.hidden = what === null;
    this.wrong.textContent = "";
    if (!what) return;
    const waits = "move" in what;
    this.root.classList.toggle("waits", waits);
    this.title.textContent = waits ? what.title : what.text;
    this.how.replaceChildren(...(waits ? [control(what.move, usesTouch())] : []));
  }

  refuse(move: Move): void {
    this.wrong.textContent = `That was ${MOVES[move].name.toLowerCase()}.`;
    this.root.classList.remove("refused");
    void this.root.offsetWidth; // starts the shake again
    this.root.classList.add("refused");
  }
}
