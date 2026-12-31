import type { Kind } from "../audio/sfx";
import type { Move } from "../game/types";
import { recall, remember } from "../storage";
import { control, MOVES, usesTouch } from "./moves";

const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

interface Device {
  touch: boolean;
  canFullscreen: boolean;
  /** An iPhone or iPad. */
  apple: boolean;
  /** Opened from the home screen. */
  installed: boolean;
}

/** What the menu offers on this device. iPhones allow full screen only from the home screen. */
export function screenOptions({ touch, canFullscreen, apple, installed }: Device) {
  return {
    fullscreen: touch && canFullscreen && !installed,
    /** Apple lets no page open the install question, so the menu explains the steps. */
    homeScreen: apple && !installed,
  };
}

/** Sent by Chrome, Edge and most Android browsers when the game can be installed. Not in TypeScript's types. */
interface InstallOffer extends Event { prompt(): Promise<unknown> }

/** iPads call themselves Macs, but no Mac has a touch screen. */
export const isApple = (userAgent: string, touchPoints: number) =>
  /iPhone|iPod|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);

const NO_FULLSCREEN = "catour.no-fullscreen";

async function requestFullscreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    // Not in TypeScript's types, and missing in Safari and Firefox.
    const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
    await orientation.lock?.("landscape");
  } catch {
    // Refused: the game still works in the page, with the "rotate your phone" screen if needed.
  }
}

export type MenuMode = "start" | "pause" | "trained" | "levels";
const WORDS: Record<MenuMode, { title: string; text: string; main: string }> = {
  start: { title: "Catour", text: "Three in the morning. One cat. One red dot.", main: "Play" },
  pause: { title: "Paused", text: "", main: "Resume" },
  levels: { title: "Choose a level", text: "", main: "" },
  trained: { title: "Well done!", text: "In a run, every dot you catch is worth 200 points.", main: "Play" },
};

/** What to know in a chase, also at its start. */
export const CHASE_RULE = "Every mistake lets the dog catch up. Sprint to get away.";
const CHASE_TEXT = "Now the dog is after you. How long can you get away?";

/** Stops the second tap of a double tap on Play from choosing whatever has appeared below the finger. */
const GUARD_MS = 300;
/** As in index.html. The way back is the last of six. */
const COLUMNS = 3;

interface Actions {
  /** Starts a run, or opens the choice of levels first. */
  play(): void;
  chase(): void;
  choose(level: number): void;
  resume(): void;
  restart(): void;
  train(): void;
  quit(): void;
  toggleSound(kind: Kind): void;
}

/** The start and pause menu. The game waits while it is open. */
export class Menu {
  private root = find<HTMLDialogElement>("menu");
  private mode: MenuMode = "start";
  /** Whether the dialog should be open. The browser may close it on its own. */
  private expected = false;
  private options = screenOptions({
    touch: usesTouch(),
    canFullscreen: document.fullscreenEnabled === true,
    apple: isApple(navigator.userAgent, navigator.maxTouchPoints),
    installed: matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches,
  });
  private wantsFullscreen = recall(NO_FULLSCREEN) === null;
  private openedAt = 0;
  /** The level that is offered first. */
  private last = 0;
  /** The button that has the focus first, unless a level is to be chosen. */
  private first = "menu-main";

  constructor(actions: Actions, levels: readonly { name: string; about: string }[], private offersChase: boolean) {
    const leave = (action: () => void) => () => {
      this.leave();
      action();
    };
    const resume = leave(actions.resume);
    const main = () => (this.mode === "pause" ? resume() : actions.play());
    levels.forEach(({ name, about }, i) => {
      const button = this.addLevelButton(leave(() => actions.choose(i)));
      const what = document.createElement("small");
      what.textContent = about;
      button.append(name, what);
    });
    this.addLevelButton(actions.quit).textContent = "Back";
    find("menu-main").addEventListener("click", main);
    find("menu-chase").addEventListener("click", actions.chase);
    find("menu-restart").addEventListener("click", leave(actions.restart));
    find("menu-train").addEventListener("click", leave(actions.train));
    find("menu-quit").addEventListener("click", actions.quit);
    for (const kind of ["effects", "music"] as const) find(`menu-${kind}`).addEventListener("click", () => actions.toggleSound(kind));
    const full = find("menu-full");
    full.hidden = !this.options.fullscreen;
    full.addEventListener("click", () => {
      this.wantsFullscreen = !this.wantsFullscreen;
      remember(NO_FULLSCREEN, "1", !this.wantsFullscreen);
      if (!this.wantsFullscreen && document.fullscreenElement) void document.exitFullscreen();
      this.showFullscreen();
    });
    this.showFullscreen();
    // For phones that are set to never rotate: full screen can turn the page by itself.
    const turn = find("menu-turn");
    turn.hidden = !this.options.fullscreen;
    turn.addEventListener("click", () => void requestFullscreen());
    this.offerInstall();
    for (const [move, { name, does }] of Object.entries(MOVES)) {
      const line = document.createElement("li");
      const what = document.createElement("span");
      const why = document.createElement("small");
      why.id = `menu-${move}`;
      why.textContent = does;
      what.append(`${name} `, why);
      line.append(control(move as Move, usesTouch()), what);
      find("menu-moves").append(line);
    }

    // Escape, or the back gesture on Android. There is nothing behind the start menu to go back to.
    this.root.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (this.mode === "pause") resume();
      else if (this.mode === "levels") actions.quit();
    });
    // Some browsers close a dialog at the second Escape, whatever the page says.
    this.root.addEventListener("close", () => {
      if (this.expected) this.root.showModal();
    });
    this.root.addEventListener("keydown", (event) => this.moveFocus(event));
  }

  get isOpen(): boolean {
    return this.expected;
  }

  get isPause(): boolean {
    return this.expected && this.mode === "pause";
  }

  /** `chase` while one is paused, and after a training that somebody did in order to play it. */
  open(mode: MenuMode, chase = false): void {
    this.mode = this.root.dataset.mode = mode;
    find("menu-chase").hidden = !this.offersChase || mode === "pause";
    this.first = chase && mode !== "pause" && this.offersChase ? "menu-chase" : "menu-main";
    const { title, text, main } = WORDS[mode];
    find("menu-title").textContent = title;
    find("menu-text").textContent = !chase ? text : mode === "pause" ? CHASE_RULE : CHASE_TEXT;
    // No street has anything purple.
    find("menu-claw").textContent = chase && mode === "pause" ? "brake" : MOVES.claw.does;
    find("menu-main").textContent = main;
    if (!this.expected) this.root.showModal();
    this.expected = true;
    this.openedAt = performance.now();
    this.focus();
  }

  openLevels(last: number): void {
    this.last = last;
    this.levelButtons.forEach((button, i) => button.classList.toggle("last", i === last));
    this.open("levels");
  }

  /** Browsers take the focus away from a button when turning the phone hides it. */
  focus(): void {
    if (this.expected) (this.mode === "levels" ? this.levelButtons[this.last]! : find(this.first)).focus();
  }

  close(): void {
    this.expected = false;
    this.root.close();
    // Or Enter, on the finish screen, could press a button that has the focus but is out of sight.
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Closes the menu and goes on in the game. */
  leave(): void {
    this.close();
    this.goFullscreen();
  }

  /** Only where it is offered and wanted. Browsers allow it only in answer to a tap or key. */
  goFullscreen(): void {
    if (this.options.fullscreen && this.wantsFullscreen && !document.fullscreenElement) void requestFullscreen();
  }

  showSound({ effects, music }: Record<Kind, boolean>): void {
    find("menu-effects").textContent = `Effects: ${effects ? "on" : "off"}`;
    find("menu-music").textContent = `Music: ${music ? "on" : "off"}`;
  }

  private get levelButtons(): HTMLButtonElement[] {
    return [...find("menu-levels").querySelectorAll("button")];
  }

  private addLevelButton(onClick: () => void): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.addEventListener("click", () => {
      if (performance.now() - this.openedAt >= GUARD_MS) onClick();
    });
    find("menu-levels").append(button);
    return button;
  }

  private offerInstall(): void {
    const button = find("menu-install");
    if (this.options.homeScreen) {
      const steps = find("menu-home");
      button.textContent = "Add to home";
      button.hidden = false;
      button.setAttribute("aria-controls", steps.id);
      button.setAttribute("aria-expanded", "false");
      button.addEventListener("click", () => {
        steps.hidden = !steps.hidden;
        button.setAttribute("aria-expanded", String(!steps.hidden));
      });
      return;
    }
    let offer: InstallOffer | null = null;
    const show = (event: InstallOffer | null) => {
      offer = event;
      const focused = document.activeElement === button;
      button.hidden = event === null;
      if (focused && button.hidden) this.focus();
    };
    // Kept by a script in index.html, because on a slow phone it can come before this code is loaded.
    show((window as { installOffer?: InstallOffer }).installOffer ?? null);
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault(); // or some browsers show a banner over the game
      show(event as InstallOffer);
    });
    window.addEventListener("appinstalled", () => show(null));
    button.addEventListener("click", () => {
      offer?.prompt().catch(() => {});
      show(null); // each offer can be used once; the browser sends another if it was declined
    });
  }

  private showFullscreen(): void {
    find("menu-full").textContent = this.wantsFullscreen ? "Full screen: on" : "Full screen: off";
  }

  /** The arrows walk through the buttons, as in any game menu. */
  private moveFocus(event: KeyboardEvent): void {
    // Holding Escape opens the menu; its repeats must not close it again.
    // Holding Enter must not press the button that gets the focus next.
    if (event.repeat && ["Escape", "Enter"].includes(event.key)) event.preventDefault();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const levels = this.mode === "levels";
    const row = levels ? COLUMNS : 1;
    const by = { ArrowDown: row, ArrowRight: 1, ArrowUp: -row, ArrowLeft: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const buttons = levels ? this.levelButtons : [...find("menu-actions").querySelectorAll("button")].filter((b) => getComputedStyle(b).display !== "none");
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(at + by + buttons.length) % buttons.length]?.focus();
  }
}
