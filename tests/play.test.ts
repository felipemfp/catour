// @vitest-environment happy-dom
// The real page, game and finish screen together. Only the drawing and the server are replaced.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import page from "../index.html?raw";
import type { Entry } from "../src/shared/leaderboard";

vi.mock("../src/render/scene", () => ({ Scene: class { draw() {} reset() {} } }));

const $ = (id: string) => document.getElementById(id) as HTMLButtonElement;
const text = (id: string) => $(id).textContent;
const slots = () => text("initials-slots");
const phase = () => $("finish").dataset.phase;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const list = (...scores: number[]): Entry[] => scores.map((score) => ({ initials: "BOT", score, timeMs: 1, catches: 0 }));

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

const added: [string, EventListener][] = [];
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "setTimeout", "Date"] });
  document.body.innerHTML = page.slice(page.indexOf("<body>") + 6, page.indexOf("<script type=\"module\" src=\"/src/main.ts\"></script>\n  </body>"));
  localStorage.clear();
  sent = [];
  load = json({ scores: [] });
  save = json({ qualified: true, scores: list(1) });
  vi.stubGlobal("fetch", (_: string, init: RequestInit) => {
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
  await import("../src/play");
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
  it("music plays through the finish screen and stops while the game is paused", async () => {
    const { Sounds } = await import("../src/audio/sfx");
    const music = vi.spyOn(Sounds.prototype, "keepMusicUp");
    await wait(100);
    expect(music).toHaveBeenCalled();
    $("start").hidden = false;
    await wait(50);
    music.mockClear();
    await wait(200);
    expect(music).not.toHaveBeenCalled();
    $("start").hidden = true;
    await wait(100);
    expect(music).toHaveBeenCalled();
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
    await import("../src/play");
    await finishRun();
    const frames = () => Number(/(\d+) frames/.exec(readout()!.textContent!)![1]);
    const first = frames();
    // Every frame of the run, to the last one: the test's screen shows one every 16 ms.
    expect(Math.abs(first - (parseFloat(text("finish-time")!) * 1000) / 16)).toBeLessThan(5);
    expect(readout()!.textContent).toContain("100% within 17 ms");
    await wait(1000);
    expect(frames()).toBe(first);
    press("Escape");
    await wait(500);
    press("r");
    await wait(1000);
    expect(frames()).toBeLessThan(100);
    $("start").hidden = false; // pauses the game
    await wait(5000);
    $("start").hidden = true;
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

it("the counter follows the catches, back to zero for a new run", async () => {
  const { Hud } = await import("../src/ui/hud");
  const { initialState } = await import("../src/game/sim");
  const hud = new Hud(() => {}, () => {}, () => {});
  const shown = (catches: number) => {
    hud.update({ ...initialState(), dot: { lead: 5, catches } });
    return text("catches");
  };
  expect([shown(1), shown(1), shown(2), shown(0)]).toEqual(["1", "1", "2", "0"]);
});
