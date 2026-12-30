// @vitest-environment happy-dom
// The real page, game and finish screen together. Only the drawing and the server are replaced.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import page from "../index.html?raw";
import type { Sharpness } from "../src/render/sharpness";
import type { Entry } from "../src/shared/leaderboard";

/** What happens while a frame is drawn. */
let drawing = () => {};
/** What the last scene was told about the sharpness. */
let drawnWith: Sharpness | undefined;
/** The levels drawn, by the name of the choice their scenery belongs to. */
const scenes: string[] = [];
let sceneries = new Map<unknown, string>();
vi.mock("../src/render/scene", () => ({
  Scene: class {
    constructor(_: unknown, scenery: unknown, _box: boolean, sharpness: Sharpness) { drawnWith = sharpness; scenes.push(sceneries.get(scenery) ?? "Living room"); }
    draw() { drawing(); }
    reset() {}
  },
}));

const $ = (id: string) => document.getElementById(id) as HTMLButtonElement;
const text = (id: string) => $(id).textContent;
const slots = () => text("initials-slots");
const phase = () => $("finish").dataset.phase;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const list = (...scores: number[]): Entry[] => scores.map((score) => ({ initials: "BOT", score, timeMs: 1, catches: 0 }));

/** Every address the page asked the server for. */
let asked: string[];
let load: () => Promise<Response>;
let save: () => Promise<Response>;
let sent: { runId: string; initials: string }[];
const json = (body: unknown, status = 200) => async () => Response.json(body, { status });
const never = () => new Promise<Response>(() => {});
const offline = async (): Promise<Response> => { throw new TypeError("offline"); };

/** As a browser does it: Enter also presses the button that has the focus. */
function press(...keys: string[]): void {
  for (const key of keys) {
    const event = new KeyboardEvent("keydown", { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true });
    const target = document.activeElement ?? document.body;
    if (target.dispatchEvent(event) && key === "Enter" && target.tagName === "BUTTON") (target as HTMLElement).click();
  }
}
/** As a browser does it: a mouse press gives a button the focus, unless the page prevents it. */
function click(target: HTMLElement): void {
  if (target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }))) target.focus();
  target.click();
}
const letter = (l: string) => document.querySelector<HTMLElement>(`[data-letter="${l}"]`)!;

async function finishRun(): Promise<void> {
  await wait(63_000); // a run without any moves takes about a second more
  for (let i = 0; i < 200 && $("finish").hidden; i++) await wait(16);
  expect($("finish").hidden).toBe(false);
}

/** However long a run without any moves takes in this level. */
async function reachEnd(): Promise<void> {
  for (let i = 0; i < 150 && $("finish").hidden; i++) await wait(1000);
  expect($("finish").hidden).toBe(false);
  await wait(500);
}

it("the dot shows through the buttons that lie over the run", () => {
  const see = /#hud button \{[^}]*background: rgb\([\d ]+\/ ([\d.]+)\)/.exec(page);
  expect(Number(see?.[1] ?? 1)).toBeLessThanOrEqual(0.5);
});

async function openPage(): Promise<void> {
  sceneries = new Map((await import("../src/levels")).CHOICES.map((c) => [c.scenery, c.name]));
  await import("../src/play");
}

const added: [string, EventListener][] = [];
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "setTimeout", "Date"] });
  document.body.innerHTML = page.slice(page.indexOf("<body>") + 6, page.indexOf("<script type=\"module\" src=\"/src/main.ts\"></script>\n  </body>"));
  localStorage.clear();
  sent = [];
  load = json({ scores: [] });
  save = json({ qualified: true, scores: list(1) });
  asked = [];
  vi.stubGlobal("fetch", (address: string, init: RequestInit) => {
    asked.push(address);
    if (init.method !== "POST") return load();
    sent.push(JSON.parse(String(init.body)));
    return save();
  });
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: unknown) => {
    added.push([type, listener as EventListener]);
    add(type, listener as EventListener);
  });
  history.replaceState(null, "", "?level=graybox"); // shorter than the apartment
  vi.resetModules();
  await openPage();
  click($("menu-main"));
  await finishRun();
});
afterEach(() => {
  for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const again = async () => { press("Escape"); await wait(500); press("r"); await finishRun(); };

describe("entering initials", () => {
  beforeEach(() => wait(500));

  it("typing and Enter saves once, and only then allows a restart", async () => {
    press("r", "a", "t");
    expect([slots(), text("run"), phase()]).toEqual(["RAT", "Run 1", "entering"]);
    press("Enter", "Enter");
    await wait(500);
    expect(sent.map((s) => s.initials)).toEqual(["RAT"]);
    expect(phase()).toBe("list");
    press("r");
    expect([$("finish").hidden, text("run")]).toEqual([true, "Run 2"]);
  });
  it("Enter still saves after letters or Erase were clicked with a mouse", async () => {
    click(letter("C"));
    press("a", "b");
    click($("initials-erase"));
    press("t", "Enter");
    await wait(0);
    expect(sent.map((s) => s.initials)).toEqual(["CAT"]);
  });
  it("Enter presses a button that was reached with Tab", () => {
    letter("Q").focus();
    press("Enter");
    expect(slots()).toBe("Q");
  });
  it("neither the Restart button nor a tap beside the letters throws the run away", () => {
    click($("restart"));
    click($("initials"));
    click($("finish"));
    expect([phase(), text("run")]).toEqual(["entering", "Run 1"]);
  });
  it("keys pressed meanwhile do not move the cat in the next run", async () => {
    const still = text("finish-time"); // a run without any moves
    press("w", "a", "d");
    press("Escape");
    await wait(500);
    press("r");
    await finishRun();
    expect(text("finish-time")).toBe(still);
  });
  it("trying again sends the same run and the same initials", async () => {
    save = offline;
    press("c", "a", "t", "Enter");
    await wait(500);
    expect(phase()).toBe("failed");
    press("Backspace", "x");
    save = json({ qualified: true, scores: list(1) });
    press("Enter");
    await wait(0);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });
  it("two runs have different ids, and the last initials are offered again", async () => {
    press("c", "a", "t", "Enter");
    await wait(500);
    press("r");
    await finishRun();
    await wait(500);
    expect(slots()).toBe("CAT");
    press("Enter");
    await wait(0);
    expect(new Set(sent.map((s) => s.runId)).size).toBe(2);
  });
});

describe("a tap or key meant for the game does not act on a screen that just appeared", () => {
  it("on the letters", async () => {
    click(letter("A"));
    press("a");
    expect(slots()).toBe("");
    await wait(500);
    press("a");
    expect(slots()).toBe("A");
  });
  it("on the result after skipping, whether by key, tap or button", async () => {
    await wait(500);
    press("Escape");
    press("r");
    click($("finish"));
    click($("restart"));
    expect([phase(), text("run")]).toEqual(["list", "Run 1"]);
    await wait(500);
    click($("finish"));
    expect(text("run")).toBe("Run 2");
  });
});

describe("while the list loads", () => {
  it("a restart waits, so that a top-5 run is not lost", async () => {
    let arrive = (_: Response) => {};
    await wait(500);
    load = () => new Promise((resolve) => (arrive = resolve));
    await again();
    await wait(500);
    press("r");
    click($("finish"));
    expect([phase(), text("run")]).toEqual(["loading", "Run 2"]);
    arrive(Response.json({ scores: [] }));
    await wait(0);
    expect(phase()).toBe("entering");
  });
});

it("letters typed during the next run do not reach the finish screen", async () => {
  await wait(500);
  save = never;
  press("Escape");
  await wait(500);
  press("r");
  press("z", "Enter");
  expect([$("finish").hidden, sent.length]).toEqual([true, 0]);
});

describe("sound", () => {
  const muted = () => $("mute").getAttribute("aria-pressed");
  beforeEach(() => wait(500));

  it("the run plays its sounds as they happen, and the finish once", async () => {
    const { Sounds } = await import("../src/audio/sfx"); // the copy this page uses
    const heard = vi.spyOn(Sounds.prototype, "play");
    press("Escape");
    await wait(500);
    press("r");
    await wait(500);
    press("w");
    await wait(50);
    expect(heard.mock.calls).toEqual([["leap"]]);
    await wait(1000);
    expect(heard.mock.calls).toEqual([["leap"], ["land"]]);
    await finishRun();
    expect(heard.mock.calls.filter(([sound]) => sound === "finish")).toHaveLength(1);
  });
  it("the chase plays through the finish screen, and the calm tune in the pause menu", async () => {
    const { Sounds } = await import("../src/audio/sfx");
    const music = vi.spyOn(Sounds.prototype, "keepMusicUp");
    const played = () => [...new Set(music.mock.calls.flat())];
    await wait(100);
    expect(played()).toEqual(["chase"]);
    press("Escape");
    await wait(500);
    press("r");
    press("p");
    await wait(50);
    music.mockClear();
    await wait(200);
    expect(played()).toEqual(["calm"]);
    press("p");
    music.mockClear();
    await wait(100);
    expect(played()).toEqual(["chase"]);
  });
  it("M mutes, except while it is a letter for the initials", async () => {
    press("m");
    expect([slots(), muted()]).toEqual(["M", "false"]);
    press("Escape");
    await wait(500);
    press("m");
    expect(muted()).toBe("true");
    press("m");
    expect(muted()).toBe("false");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "m", code: "KeyM", repeat: true }));
    expect(muted()).toBe("false");
  });
  it("M mutes on the finish screen whenever it is not a letter", async () => {
    let fail = () => {};
    save = () => new Promise((_, reject) => (fail = () => reject(new TypeError("offline"))));
    press("c", "a", "t", "Enter", "m");
    expect([phase(), muted()]).toEqual(["saving", "true"]);
    fail();
    await wait(0);
    press("m");
    expect([phase(), muted(), slots()]).toEqual(["failed", "false", "CAT"]);
  });
  it("the button works on the finish screen, and Enter still saves afterwards", async () => {
    press("c", "a", "t");
    click($("mute"));
    expect([muted(), phase(), slots()]).toEqual(["true", "entering", "CAT"]);
    press("Enter");
    await wait(0);
    expect([muted(), sent.length]).toEqual(["true", 1]);
  });
  it("the button shows after a reload that the sound is off", async () => {
    localStorage.setItem("catour.muted", "1");
    vi.resetModules();
    await import("../src/play");
    expect(muted()).toBe("true");
  });
  it("the button mutes without restarting, and later keys do not press it again", async () => {
    press("Escape");
    await wait(500);
    press("r");
    click($("mute"));
    press("Enter");
    expect([muted(), text("run")]).toEqual(["true", "Run 2"]);
  });
});

describe("?fps", () => {
  const readout = () => document.getElementById("fps");

  it("is not there unless asked for", () => expect(readout()).toBeNull());
  it("measures each run by itself, and keeps the result on the finish screen", async () => {
    history.replaceState(null, "", "?level=graybox&fps");
    for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
    vi.resetModules();
    $("finish").hidden = true;
    ($("menu") as unknown as HTMLDialogElement).close();
    await import("../src/play");
    click($("menu-main"));
    await finishRun();
    const frames = () => Number(/(\d+) frames/.exec(readout()!.textContent!)![1]);
    const first = frames();
    // Every frame of the run, to the last one: the test's screen shows one every 16 ms.
    expect(Math.abs(first - (parseFloat(text("finish-time")!) * 1000) / 16)).toBeLessThan(5);
    expect(readout()!.textContent).toContain("0% late");
    expect(readout()!.textContent).toContain("no freezes");
    await wait(1000);
    expect(frames()).toBe(first);
    press("Escape");
    await wait(500);
    press("r");
    await wait(1000);
    expect(frames()).toBeLessThan(100);
    press("p");
    await wait(5000);
    press("p");
    await wait(1000);
    expect(readout()!.textContent).toContain("slowest 16 ms");

    // A hidden page gets no frames at all until it is shown again.
    const real = window.requestAnimationFrame;
    const held: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => held.push(frame));
    await wait(20);
    document.dispatchEvent(new Event("visibilitychange"));
    await wait(5000);
    vi.stubGlobal("requestAnimationFrame", real);
    held.forEach((frame) => real(frame));
    await wait(1000);
    expect(readout()!.textContent).toContain("slowest 16 ms");
  });
});

it("?fps tells where a freeze was, at the time on the screen, and how long the game took for that frame", async () => {
  await visit("?level=graybox&fps");
  click($("menu-main"));
  await wait(3000);
  const real = window.requestAnimationFrame;
  const clock = performance.now.bind(performance);
  let [late, spent] = [0, 0];
  vi.spyOn(performance, "now").mockImplementation(() => clock() + spent);
  vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => real((now) => frame(now + late)));
  await wait(32);
  drawing = () => { spent += 40; };
  await wait(16);
  drawing = () => {};
  late = 300;
  const shown = Number(text("timer"));
  await wait(1000);
  const [, at, x, ms, game] = /1 freeze: ([\d.]+) s, (\d+) m: (\d+) ms \(game (\d+)/.exec(document.getElementById("fps")!.textContent!)!.map(Number);
  expect(Math.abs(at! - shown)).toBeLessThan(0.1);
  expect(x).toBeGreaterThan(5);
  expect([ms, game]).toEqual([316, 40]);
});

it("the counter follows the catches, back to zero for a new run", async () => {
  const { Hud } = await import("../src/ui/hud");
  const { initialState } = await import("../src/game/sim");
  const hud = new Hud({ onRestart() {}, onMute() {}, onMuteKey() {}, onPause() {}, onSkip() {} });
  const shown = (catches: number) => {
    hud.update({ ...initialState(), dot: { lead: 5, catches } });
    return text("catches");
  };
  expect([shown(1), shown(1), shown(2), shown(0)]).toEqual(["1", "1", "2", "0"]);
});

/** Loads the page again, as a new visit. */
async function visit(address: string): Promise<void> {
  for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
  document.body.innerHTML = page.slice(page.indexOf("<body>") + 6, page.indexOf("<script type=\"module\" src=\"/src/main.ts\"></script>\n  </body>"));
  history.replaceState(null, "", address);
  vi.resetModules();
  await openPage();
}
const menu = () => {
  const dialog = $("menu") as unknown as HTMLDialogElement;
  return dialog.open ? dialog.dataset.mode : null;
};
const playing = () => document.body.dataset.playing;
const levels = () => [...$("menu-levels").querySelectorAll<HTMLButtonElement>("button")];
/** Chooses a level by its name, once the choice has been on the screen for a moment. */
async function choose(name: string): Promise<void> {
  await wait(400);
  click(levels().find((b) => b.textContent!.startsWith(name))!);
}

describe("the menu", () => {
  beforeEach(() => visit("?level=graybox"));

  it("waits at the start, with the focus on Play and every move listed", async () => {
    await wait(3000);
    expect([menu(), text("timer"), text("menu-main"), document.activeElement?.id]).toEqual(["start", "", "Play", "menu-main"]);
    expect([...$("menu-moves").children].map((li) => li.textContent!.slice(0, 6))).toEqual(["W or ↑", "S or ↓", "D or →", "A or ←"]);
    press("p", "r", "Escape");
    expect([menu(), text("run")]).toEqual(["start", ""]);
  });
  it.each(["p", "Escape", "button"])("pausing with %s stops the clock, and Resume goes on from there", async (how) => {
    click($("menu-main"));
    await wait(2000);
    if (how === "button") click($("pause"));
    else press(how);
    const before = text("timer");
    await wait(10_000);
    expect([menu(), text("timer"), text("menu-main"), document.activeElement?.id]).toEqual(["pause", before, "Resume", "menu-main"]);
    press("Enter");
    await wait(100);
    expect([menu(), text("run")]).toEqual([null, "Run 1"]);
    expect(Number(text("timer")) - Number(before)).toBeLessThan(0.12);
  });
  it("pausing and starting over cut a cry short", async () => {
    const { Sounds } = await import("../src/audio/sfx");
    click($("menu-main"));
    await wait(100);
    const hush = vi.spyOn(Sounds.prototype, "hush");
    press("p");
    expect(hush).toHaveBeenCalledTimes(1);
    press("p");
    press("r");
    expect(hush).toHaveBeenCalledTimes(2);
  });
  it("a move pressed in the pause menu does not reach the cat", async () => {
    const { Sounds } = await import("../src/audio/sfx");
    const heard = vi.spyOn(Sounds.prototype, "play");
    click($("menu-main"));
    await wait(200);
    press("p", "w", "ArrowUp", "p");
    await wait(200);
    expect(heard).not.toHaveBeenCalled();
    press("ArrowUp");
    await wait(50);
    expect(heard.mock.calls).toEqual([["leap"]]);
  });
  it("Restart and R start over, and Main menu goes back", async () => {
    click($("menu-main"));
    await wait(2000);
    press("p");
    click($("menu-restart"));
    await wait(100);
    expect([menu(), text("run"), Number(text("timer")) < 0.2]).toEqual([null, "Run 2", true]);
    press("p", "r");
    expect([menu(), text("run")]).toEqual([null, "Run 3"]);
    press("p");
    click($("menu-quit"));
    expect(menu()).toBe("start");
  });
  it("hiding the page pauses the run", async () => {
    click($("menu-main"));
    await wait(500);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    hidden.mockReturnValue(false);
    expect(menu()).toBe("pause");
  });
  it.each([
    ["turning the phone upright", "(orientation: portrait) and (pointer: coarse)"],
    ["leaving full screen", null],
  ])("%s pauses the run", async (_, query) => {
    const list = Object.assign(new EventTarget(), { matches: false });
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((asked) => (asked === query ? (list as MediaQueryList) : real(asked)));
    await visit("?level=graybox");
    click($("menu-main"));
    await wait(500);
    list.matches = true;
    if (query) list.dispatchEvent(new Event("change"));
    else document.dispatchEvent(new Event("fullscreenchange"));
    expect(menu()).toBe("pause");
  });
  /** What a browser sends for Escape or the back gesture while a dialog is open. */
  const back = () => $("menu").dispatchEvent(new Event("cancel", { cancelable: true }));
  it("the back gesture resumes a paused run, but does not close the start menu", async () => {
    expect([back(), menu()]).toEqual([false, "start"]);
    ($("menu") as unknown as HTMLDialogElement).close(); // some browsers insist
    await wait(0);
    expect(menu()).toBe("start");
    click($("menu-main"));
    await wait(100);
    press("p");
    expect([back(), menu()]).toEqual([false, null]);
  });
  it("one press of Escape, however long, pauses and does not resume", async () => {
    click($("menu-main"));
    await wait(100);
    const escape = (repeat: boolean) => {
      const event = new KeyboardEvent("keydown", { key: "Escape", code: "Escape", repeat, bubbles: true, cancelable: true });
      (menu() ? $("menu") : document.body).dispatchEvent(event);
      return event.defaultPrevented; // or the browser would pass it on to the open dialog
    };
    expect([escape(false), menu()]).toEqual([true, "pause"]);
    expect([escape(true), menu()]).toEqual([true, "pause"]);
    expect(escape(false)).toBe(false);
    press("p");
    expect([escape(true), menu()]).toEqual([true, null]);
  });
  it("the timer starts again at 0.00 after a longer time", async () => {
    click($("menu-main"));
    await wait(12_000);
    // Each in a cell of fixed width, because the digits of the font are not equally wide.
    expect([...$("timer").children].map((cell) => cell.textContent).join("")).toBe(text("timer"));
    expect([...$("timer").children].map((cell) => cell.className)).toEqual(["", "", "point", "", ""]);
    expect(text("timer")).toMatch(/^1[12]\.\d\d$/);
    press("r");
    await wait(30);
    expect(text("timer")).toMatch(/^0\.0\d$/);
  });
  it("arrows walk through the buttons and wrap around", () => {
    press("ArrowDown");
    expect(document.activeElement?.id).not.toBe("menu-main");
    press("ArrowUp", "ArrowUp", "ArrowDown");
    expect(document.activeElement?.id).toBe("menu-main");
  });
  it("sound can be switched from the menu, by button or M", () => {
    const shown = () => [text("menu-effects"), text("menu-music"), $("mute").getAttribute("aria-pressed")];
    click($("menu-music"));
    expect(shown()).toEqual(["Effects: on", "Music: off", "false"]);
    click($("menu-effects"));
    expect(shown()).toEqual(["Effects: off", "Music: off", "true"]);
    press("m");
    expect(shown()[2]).toBe("false");
  });
  it("opens from the finished run, but never while the initials are being typed", async () => {
    click($("menu-main"));
    await finishRun();
    await wait(500);
    press("p");
    click($("finish-menu"));
    expect([menu(), phase()]).toEqual([null, "entering"]);
    press("Escape"); // skips the initials, and nothing else
    expect([menu(), phase()]).toEqual([null, "list"]);
    await wait(500);
    press("Escape");
    expect([menu(), $("finish").hidden, text("run")]).toEqual(["start", true, "Run 1"]);
  });
});

describe("the training", () => {
  beforeEach(() => visit("/"));
  const lesson = () => ($("lesson").hidden ? null : text("lesson-title"));
  /** Does what each lesson says until the end. */
  async function follow(): Promise<void> {
    for (let i = 0; i < 4000 && menu() === null; i++) {
      const how = text("lesson-how");
      if (!$("lesson").hidden && how) press(how[0]!.toLowerCase());
      await wait(16);
    }
  }

  it("comes first, waits for the right move, and says when it was another", async () => {
    click($("menu-main"));
    expect(playing()).toBe("training");
    await wait(20_000);
    expect([lesson(), text("lesson-how")]).toEqual(["Leap", "W or ↑"]);
    press("s");
    await wait(50);
    expect([lesson(), text("lesson-wrong")]).toEqual(["Leap", "That was slip."]);
    const { Sounds } = await import("../src/audio/sfx");
    const heard = vi.spyOn(Sounds.prototype, "play");
    press("w");
    await wait(100);
    // The time spent waiting is not made up for: the cat has only just left the ground.
    expect([lesson(), text("lesson-wrong"), heard.mock.calls]).toEqual([null, "", [["leap"]]]);
  });
  it("ends in the menu without sending a score, and Play then starts the real run", async () => {
    sent = [];
    click($("menu-main"));
    await follow();
    expect([menu(), text("menu-title"), sent.length, $("finish").hidden]).toEqual(["trained", "Well done!", 0, true]);
    click($("menu-main"));
    await choose("Apartment");
    expect([playing(), text("run")]).toEqual(["run", "Run 1"]);
    await visit("/");
    click($("menu-main"));
    expect(menu()).toBe("levels");
  });
  it("shows tips on the way, in its own room, and lets the cat sit down before the menu comes", async () => {
    scenes.length = 0;
    click($("menu-main"));
    await wait(100);
    expect([lesson(), text("lesson-how"), scenes]).toEqual(["The cat runs by itself. You choose the moves.", "", ["Living room"]]);
    const { Sounds } = await import("../src/audio/sfx");
    let finished = 0;
    vi.spyOn(Sounds.prototype, "play").mockImplementation((sound) => { if (sound === "finish") finished = performance.now(); });
    await follow();
    expect(performance.now() - finished).toBeGreaterThan(1000);
    click($("menu-main"));
    await choose("Apartment");
    expect(scenes).toEqual(["Living room", "Apartment"]);
  });
  it("can be skipped for good, and chosen again from the menu", async () => {
    click($("menu-main"));
    await wait(1000);
    click($("skip"));
    expect([playing(), text("run")]).toEqual(["run", "Run 1"]);
    press("p");
    click($("menu-train"));
    expect(playing()).toBe("training");
    press("p", "r");
    expect([playing(), menu()]).toEqual(["training", null]);
    await visit("/");
    click($("menu-main"));
    expect(menu()).toBe("levels");
  });
});

describe("on a machine that cannot keep up", () => {
  /** Every frame takes this long, in milliseconds. */
  let gap = 16;
  beforeEach(async () => {
    localStorage.setItem("catour.trained", "1");
    gap = 16;
    const real = window.requestAnimationFrame;
    let [now, seen] = [0, 0];
    // The games of earlier visits still draw as well, in the same frames.
    vi.stubGlobal("requestAnimationFrame", (frame: FrameRequestCallback) => real((at) => {
      if (at !== seen) now += gap;
      seen = at;
      frame(now);
    }));
    await visit("/");
    click($("menu-main"));
    await choose("Apartment");
  });
  /** Two late frames in every ten. */
  const struggle = async (rounds: number) => { for (let i = 0; i < rounds; i++) { gap = 34; await wait(32); gap = 16; await wait(128); } };

  it("the run gets fewer pixels, and so does the next level", async () => {
    await wait(3000);
    expect(drawnWith!.most).toBe(2);
    await struggle(24);
    expect(drawnWith!.most).toBe(1.5);
    press("p");
    click($("menu-quit"));
    click($("menu-main"));
    await choose("Rooftops");
    expect([scenes.at(-1), drawnWith!.most]).toEqual(["Rooftops", 1.5]);
  });
  it("frames in the menu do not count, nor does the time there", async () => {
    press("p");
    await struggle(60);
    expect(drawnWith!.most).toBe(2);
    for (let i = 0; i < 60; i++) {
      press("p"); // goes on
      await wait(100);
      press("p");
      gap = 3000;
      await wait(48);
      gap = 16;
      expect(drawnWith!.most).toBe(2);
    }
  });
  it("nor on the finish screen", async () => {
    await reachEnd();
    const counted = vi.spyOn(drawnWith!, "frame");
    const paused = vi.spyOn(drawnWith!, "pause");
    await struggle(60);
    expect([counted.mock.calls.length, paused.mock.calls.length > 0, drawnWith!.most]).toEqual([0, true, 2]);
  });
});

describe("choosing a level", () => {
  const names = ["Apartment", "Rooftops", "Stairwell", "Corner shop", "Next door"];
  beforeEach(() => {
    localStorage.setItem("catour.trained", "1");
    return visit("/");
  });
  const focused = () => document.activeElement!.textContent!;

  it("Play offers every level and the way back", async () => {
    click($("menu-main"));
    expect([menu(), text("menu-title")]).toEqual(["levels", "Choose a level"]);
    expect(levels().map((b, i) => b.textContent!.startsWith(names[i] ?? "Back"))).toEqual([true, true, true, true, true, true]);
    expect(focused()).toMatch(/^Apartment/);
    await wait(2000);
    expect([menu(), text("timer")]).toEqual(["levels", ""]);
  });
  it.each(["Back", "Escape", "the back gesture"])("%s leads back to the start menu", async (how) => {
    click($("menu-main"));
    if (how === "Back") await choose("Back");
    else $("menu").dispatchEvent(new Event("cancel", { cancelable: true }));
    expect([menu(), document.activeElement?.id, text("run")]).toEqual(["start", "menu-main", ""]);
  });
  it("the arrows walk along the rows and between them", () => {
    click($("menu-main"));
    press("ArrowRight");
    expect(focused()).toMatch(/^Rooftops/);
    press("ArrowDown");
    expect(focused()).toMatch(/^Next door/);
    press("ArrowUp", "ArrowLeft", "ArrowLeft");
    expect(focused()).toBe("Back");
  });
  it("a double tap on Play does not choose what appears below the finger", async () => {
    click($("menu-main"));
    click(levels()[2]!);
    expect(menu()).toBe("levels");
    await wait(400);
    click(levels()[2]!);
    expect([menu(), text("run")]).toEqual([null, "Run 1"]);
  });
  it("starts the chosen level, and Restart stays in it", async () => {
    scenes.length = 0;
    click($("menu-main"));
    await choose("Rooftops");
    expect([playing(), scenes.at(-1)]).toEqual(["run", "Rooftops"]);
    scenes.length = 0;
    await wait(500);
    press("r");
    expect([text("run"), scenes]).toEqual(["Run 2", []]);
  });
  it("the last one is offered first, also after a reload", async () => {
    click($("menu-main"));
    await choose("Corner shop");
    press("p");
    click($("menu-quit"));
    click($("menu-main"));
    expect(focused()).toMatch(/^Corner shop/);
    await visit("/");
    click($("menu-main"));
    expect(focused()).toMatch(/^Corner shop/);
    expect(levels().filter((b) => b.classList.contains("last")).length).toBe(1);
  });
  it("an unknown remembered level does no harm", async () => {
    localStorage.setItem("catour.level", "gone-1");
    await visit("/");
    click($("menu-main"));
    expect(focused()).toMatch(/^Apartment/);
  });
  it("a run is compared with, and saved to, the list of its own level", async () => {
    asked = [];
    click($("menu-main"));
    await choose("Next door");
    await wait(30_000);
    await finishRun();
    await wait(500);
    expect(asked).toEqual(["/api/levels/neighbour-1/scores"]);
    expect(text("finish-runs")).toContain("Next door");
    press("c", "a", "t", "Enter");
    await wait(500);
    expect(asked).toEqual(["/api/levels/neighbour-1/scores", "/api/levels/neighbour-1/scores"]);
    asked = [];
    press("Escape");
    click($("menu-main"));
    await choose("Stairwell");
    await wait(40_000);
    await finishRun();
    expect(asked).toEqual(["/api/levels/stairwell-1/scores"]);
  });
  it("counts the runs of each level by itself", async () => {
    click($("menu-main"));
    await choose("Rooftops");
    press("r");
    expect(text("run")).toBe("Run 2");
    press("p");
    click($("menu-quit"));
    click($("menu-main"));
    await choose("Stairwell");
    expect(text("run")).toBe("Run 1");
  });
  describe("going on after a finish", () => {
    /** Plays a level to its end, and leaves the initials out. */
    const finish = async (name: string) => {
      click($("menu-main"));
      await choose(name);
      await finishAndSkip();
    };
    const finishAndSkip = async () => {
      await reachEnd();
      press("Escape");
      await wait(500);
      expect(phase()).toBe("list");
    };
    const label = () => $("finish-next").firstChild!.textContent;

    it.each(["button", "key"])("one press of the %s starts the next level, once", async (how) => {
      await finish("Apartment");
      expect(label()).toBe("Next: Rooftops");
      scenes.length = 0;
      if (how === "button") click($("finish-next")); else press("n");
      expect([$("finish").hidden, menu(), text("run"), scenes]).toEqual([true, null, "Run 1", ["Rooftops"]]);
      await finishAndSkip();
      expect([text("finish-runs"), label()]).toEqual(["Rooftops · 1 run this session", "Next: Stairwell"]);
    });
    it("Run again stays in the level, and the next visit offers the level that was reached", async () => {
      await finish("Apartment");
      click($("finish-again"));
      expect([$("finish").hidden, text("run")]).toEqual([true, "Run 2"]);
      await finishAndSkip();
      click($("finish-next"));
      await visit("/");
      click($("menu-main"));
      expect(focused()).toMatch(/^Rooftops/);
    });
    it("after the last level it opens the choice of levels", async () => {
      await finish("Next door");
      expect(label()).toBe("Choose a level");
      click($("finish-next"));
      expect([menu(), $("finish").hidden]).toEqual(["levels", true]);
      await choose("Corner shop");
      expect([menu(), text("run")]).toEqual([null, "Run 1"]);
    });
    it("does nothing while a score can still be lost, or right after it was skipped", async () => {
      click($("menu-main"));
      await choose("Apartment");
      await reachEnd();
      press("n");
      click($("finish-next"));
      expect([phase(), slots(), $("finish").hidden]).toEqual(["entering", "N", false]);
      press("Escape", "n");
      click($("finish-next"));
      expect([phase(), $("finish").hidden]).toEqual(["list", false]);
    });
    it("N does nothing during a run", async () => {
      click($("menu-main"));
      await choose("Apartment");
      await wait(2000);
      press("n");
      expect([scenes.at(-1), text("run"), Number(text("timer")) > 1]).toEqual(["Apartment", "Run 1", true]);
    });
    it("a held N, or one with Ctrl, Cmd or Alt, does nothing", async () => {
      await finish("Apartment");
      const n = (how: KeyboardEventInit) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "n", code: "KeyN", bubbles: true, ...how }));
      for (const how of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) n(how);
      expect([scenes.at(-1), $("finish").hidden]).toEqual(["Apartment", false]);
      n({});
      expect(scenes.at(-1)).toBe("Rooftops");
    });
    it("is not offered when the address asks for one level", async () => {
      await visit("?level=rooftops-1");
      click($("menu-main"));
      await finishAndSkip();
      expect($("finish-next").hidden).toBe(true);
      press("n");
      expect($("finish").hidden).toBe(false);
    });
  });
  it("somebody new who opens the address of one level still gets the training first", async () => {
    localStorage.clear();
    await visit("?level=rooftops-1");
    click($("menu-main"));
    expect(playing()).toBe("training");
    click($("skip"));
    expect([playing(), scenes.at(-1)]).toEqual(["run", "Rooftops"]);
  });
  it("on the live site, levels that are not drawn yet are neither offered nor opened by address", async () => {
    vi.doMock("../src/levels", async (original) => {
      const real = await original<typeof import("../src/levels")>();
      return { ...real, offered: () => real.CHOICES.slice(0, 2) };
    });
    localStorage.setItem("catour.level", "shop-1");
    await visit("?level=shop-1");
    click($("menu-main"));
    expect(levels().map((b) => b.firstChild!.textContent)).toEqual(["Apartment", "Rooftops", "Back"]);
    expect(focused()).toMatch(/^Apartment/);
    vi.doUnmock("../src/levels");
  });
  it("with a single level there is nothing to choose", async () => {
    vi.doMock("../src/levels", async (original) => {
      const real = await original<typeof import("../src/levels")>();
      return { ...real, offered: () => real.CHOICES.slice(0, 1) };
    });
    await visit("/");
    click($("menu-main"));
    expect([menu(), text("run"), scenes.at(-1)]).toEqual([null, "Run 1", "Apartment"]);
    vi.doUnmock("../src/levels");
  });
  it("?level opens one level directly", async () => {
    await visit("?level=rooftops-1");
    click($("menu-main"));
    expect([menu(), scenes.at(-1)]).toEqual([null, "Rooftops"]);
  });
});

describe("a browser that blocks storage", () => {
  beforeEach(() => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw new DOMException("blocked", "SecurityError"); });
    return visit("/");
  });
  it("still gets from the training to the real run, and stays there", async () => {
    click($("menu-main"));
    expect(playing()).toBe("training");
    click($("skip"));
    expect([playing(), text("run")]).toEqual(["run", "Run 1"]);
    press("p");
    click($("menu-quit"));
    click($("menu-main"));
    await choose("Apartment");
    expect([playing(), text("run")]).toEqual(["run", "Run 2"]);
  });
});

describe("keys in the menu", () => {
  beforeEach(() => visit("?level=graybox"));
  const hold = (key: string, extra: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true, ...extra });
    document.activeElement!.dispatchEvent(event);
    return event.defaultPrevented;
  };
  it("holding Enter presses only one button, although the focus moves on to another", () => {
    expect([hold("Enter"), hold("Enter", { repeat: true })]).toEqual([false, true]);
  });
  it("leaves browser shortcuts alone", () => {
    expect([hold("ArrowLeft", { altKey: true }), hold("ArrowLeft")]).toEqual([false, true]);
  });
  it("has a name for screen readers", () => {
    expect(text($("menu").getAttribute("aria-labelledby")!)).toBe("Catour");
  });
});

describe("on a phone", () => {
  let full: Element | null;
  let upright: EventTarget & { matches: boolean };
  const asked = vi.fn(async () => { full = document.documentElement; });
  beforeEach(async () => {
    full = null;
    asked.mockClear();
    upright = Object.assign(new EventTarget(), { matches: false });
    vi.spyOn(window, "matchMedia").mockImplementation((query) => (
      query.startsWith("(orientation: portrait)") ? upright : { matches: query === "(pointer: coarse)" }
    ) as MediaQueryList);
    Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
    Object.defineProperty(document, "fullscreenElement", { get: () => full, configurable: true });
    document.documentElement.requestFullscreen = asked;
    await visit("?level=graybox");
  });
  afterEach(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false, configurable: true });
    Object.defineProperty(document, "fullscreenElement", { value: null, configurable: true });
  });
  const leaveFull = () => { full = null; document.dispatchEvent(new Event("fullscreenchange")); };

  it("Play goes full screen, and so does going on after leaving it", () => {
    click($("menu-main"));
    expect(asked).toHaveBeenCalledTimes(1);
    leaveFull();
    expect(menu()).toBe("pause");
    click($("menu-main"));
    expect(asked).toHaveBeenCalledTimes(2);
  });
  it("a new run goes back to full screen if that was left on the finish screen", async () => {
    click($("menu-main"));
    await finishRun();
    await wait(500);
    leaveFull();
    press("Escape");
    await wait(500);
    asked.mockClear();
    click($("finish"));
    expect([text("run"), asked.mock.calls.length]).toEqual(["Run 2", 1]);
  });
  it("full screen can be switched off, also for the next visit", async () => {
    click($("menu-full"));
    click($("menu-main"));
    await visit("?level=graybox");
    expect(text("menu-full")).toBe("Full screen: off");
    click($("menu-main"));
    expect(asked).not.toHaveBeenCalled();
  });
  it("a phone that never rotates can be turned with the button", () => {
    click($("menu-turn"));
    expect(asked).toHaveBeenCalledTimes(1);
  });
  it("the menus play the calm tune; an upright phone without a menu and a hidden page play none", async () => {
    const { Sounds } = await import("../src/audio/sfx");
    const music = vi.spyOn(Sounds.prototype, "keepMusicUp");
    const stop = vi.spyOn(Sounds.prototype, "stopMusic");
    const heard = async () => {
      music.mockClear();
      stop.mockClear();
      await wait(100);
      return [[...new Set(music.mock.calls.flat())], stop.mock.calls.length > 0];
    };
    expect([menu(), await heard()]).toEqual(["start", [["calm"], false]]);
    click($("menu-main"));
    expect(await heard()).toEqual([["chase"], false]);
    upright.matches = true; // no change event, so no pause menu
    expect(await heard()).toEqual([[], true]);
    upright.matches = false;
    vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    stop.mockClear();
    document.dispatchEvent(new Event("visibilitychange"));
    expect(stop).toHaveBeenCalled();
    expect(await heard()).toEqual([[], true]);
  });
  it.each(["p", "r", "back"])("nothing (%s) makes the run go on unseen while the phone is upright", async (how) => {
    const turn = (to: boolean) => { upright.matches = to; upright.dispatchEvent(new Event("change")); };
    click($("menu-main"));
    await wait(500);
    turn(true);
    if (how === "back") $("menu").dispatchEvent(new Event("cancel", { cancelable: true }));
    else press(how);
    const before = text("timer");
    turn(false);
    await wait(500);
    expect([menu(), text("timer")]).toEqual(["pause", before]);
  });
  it("N does not start the next level unseen while the phone is upright", async () => {
    localStorage.setItem("catour.trained", "1");
    await visit("/");
    click($("menu-main"));
    await choose("Apartment");
    await reachEnd();
    press("Escape");
    await wait(500);
    upright.matches = true;
    press("n");
    expect([scenes.at(-1), $("finish").hidden]).toEqual(["Apartment", false]);
    upright.matches = false;
    press("n");
    expect(scenes.at(-1)).toBe("Rooftops");
  });
  it("the menu has the focus again after the phone was turned back", async () => {
    click($("menu-main"));
    await wait(100);
    upright.dispatchEvent(new Event("change"));
    (document.activeElement as HTMLElement).blur(); // a browser does this when the button is hidden
    upright.dispatchEvent(new Event("change"));
    expect(document.activeElement?.id).toBe("menu-main");
  });
  it("speaks of swipes and taps, not of keys", () => {
    expect($("menu-moves").textContent).toContain("Swipe up");
    expect($("menu-moves").textContent).not.toContain(" or ");
    expect([...$("finish").querySelectorAll("kbd")].map((key) => key.hidden)).toEqual([true, true]);
  });
});

describe("installing", () => {
  const offer = () => {
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: vi.fn(async () => ({ outcome: "dismissed" })) });
    window.dispatchEvent(event);
    return event;
  };
  beforeEach(() => visit("?level=graybox"));

  it("the button appears once the browser allows it, and opens the browser's own question", () => {
    expect($("menu-install").hidden).toBe(true);
    const event = offer();
    expect([event.defaultPrevented, $("menu-install").hidden, text("menu-install")]).toEqual([true, false, "Install app"]);
    click($("menu-install"));
    expect([event.prompt.mock.calls.length, menu()]).toEqual([1, "start"]);
    // The browser answers each offer only once.
    expect([$("menu-install").hidden, document.activeElement?.id]).toEqual([true, "menu-main"]);
    offer();
    expect($("menu-install").hidden).toBe(false);
  });
  it("the button goes away when the game was installed in another way", () => {
    offer();
    window.dispatchEvent(new Event("appinstalled"));
    expect($("menu-install").hidden).toBe(true);
  });
  it("an offer that came before the game was loaded is not lost", async () => {
    const early = Object.assign(new Event("beforeinstallprompt"), { prompt: vi.fn(async () => {}) });
    Object.assign(window, { installOffer: early });
    await visit("?level=graybox");
    delete (window as { installOffer?: unknown }).installOffer;
    click($("menu-install"));
    expect(early.prompt).toHaveBeenCalledTimes(1);
  });
  it("installing it in another way does not lose the focus", () => {
    offer();
    $("menu-install").focus();
    window.dispatchEvent(new Event("appinstalled"));
    expect(document.activeElement?.id).toBe("menu-main");
  });
  it.each(["standalone", "fullscreen"])("the installed game (%s) on an iPhone shows no button", async (mode) => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)");
    vi.spyOn(window, "matchMedia").mockImplementation((query) => (
      Object.assign(new EventTarget(), { matches: query.includes(`(display-mode: ${mode})`) }) as unknown as MediaQueryList));
    await visit("?level=graybox");
    expect($("menu-install").hidden).toBe(true);
  });
  it("on an iPhone, the button shows and hides the steps", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)");
    await visit("?level=graybox");
    expect([text("menu-install"), $("menu-install").hidden, $("menu-home").hidden]).toEqual(["Add to home", false, true]);
    click($("menu-install"));
    expect([$("menu-home").hidden, $("menu-install").getAttribute("aria-expanded")]).toEqual([false, "true"]);
    click($("menu-install"));
    expect([$("menu-home").hidden, $("menu-install").getAttribute("aria-expanded")]).toEqual([true, "false"]);
  });
});
