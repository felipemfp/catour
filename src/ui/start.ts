interface Device {
  touch: boolean;
  canFullscreen: boolean;
  iPhone: boolean;
  /** Full screen now, or opened from the home screen. */
  alreadyFull: boolean;
  hintSeen: boolean;
}

/** Which start screen to show, if any. iPhones allow full screen only from the home screen. */
export function promptFor(device: Device): "fullscreen" | "home-screen" | null {
  if (!device.touch || device.alreadyFull) return null;
  if (device.canFullscreen) return "fullscreen";
  return device.iPhone && !device.hintSeen ? "home-screen" : null;
}

const HINT_KEY = "catour.home-screen-hint";

/** Storage can be blocked, for example in private browsing. The hint then just shows again. */
function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberHint(): void {
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {
    // Nothing to do: the hint shows again next time.
  }
}

async function goFullscreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    // Not in TypeScript's types, and missing in Safari and Firefox.
    const orientation = screen.orientation as ScreenOrientation & { lock?: (to: string) => Promise<void> };
    await orientation.lock?.("landscape");
  } catch {
    // Refused: the game still works in the page, with the "rotate your phone" screen if needed.
  }
}

/** The screen that offers full screen on phones. The game waits while it is open. */
export class StartScreen {
  private root = document.getElementById("start")!;

  constructor() {
    document.getElementById("start-full")!.addEventListener("click", () => {
      this.root.hidden = true;
      void goFullscreen();
    });
    document.getElementById("start-page")!.addEventListener("click", () => {
      this.root.hidden = true;
      if (this.root.dataset.prompt === "home-screen") rememberHint();
    });
    // Leaving full screen, often by an accidental gesture, pauses the run and offers it again.
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) this.offer();
    });
    this.offer();
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  private offer(): void {
    const prompt = promptFor({
      touch: matchMedia("(pointer: coarse)").matches,
      canFullscreen: document.fullscreenEnabled === true,
      iPhone: /iPhone|iPod/.test(navigator.userAgent),
      alreadyFull:
        Boolean(document.fullscreenElement) ||
        matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches,
      hintSeen: hintSeen(),
    });
    this.root.hidden = prompt === null;
    if (prompt) this.root.dataset.prompt = prompt;
  }
}
