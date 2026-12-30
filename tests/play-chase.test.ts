// @vitest-environment happy-dom
// The dog chase on the real page. Only the drawing and the server are replaced, as in play.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import page from "../index.html?raw";
import type { Level, SimState } from "../src/game/types";
import type { Entry } from "../src/shared/leaderboard";

/** What was drawn last. */
let drawn: { level: Level; state: SimState; seconds: number };
/** Whether the dog on the picture begins to bark. */
let barks = false;
vi.mock("../src/render/scene", () => ({
  Scene: class {
    draw(level: Level, _: SimState, state: SimState, __: number, seconds: number) { drawn = { level, state, seconds }; }
    reset() {}
    get barks() { return barks; }
  },
}));

const $ = (id: string) => document.getElementById(id) as HTMLButtonElement;
const text = (id: string) => $(id).textContent;
const phase = () => $("finish").dataset.phase;
const playing = () => document.body.dataset.playing;
const focused = () => document.activeElement?.id;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const menu = () => {
  const dialog = $("menu") as unknown as HTMLDialogElement;
  return dialog.open ? dialog.dataset.mode : null;
};
/** Five runs, from the best to the worst. */
const list = (...scores: number[]): Entry[] => scores.map((score) => ({ initials: "BOT", score, timeMs: score * 10, catches: 0 }));
const TOO_GOOD = list(59_000, 58_000, 57_000, 56_000, 55_000);

/** Every address the page asked the server for, and every run it sent. */
let asked: string[];
let sent: { timeMs: number; catches: number; initials: string }[];
let scores: Entry[];

function press(...keys: string[]): void {
  for (const key of keys) {
    const event = new KeyboardEvent("keydown", { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, bubbles: true, cancelable: true });
    const target = document.activeElement ?? document.body;
    if (target.dispatchEvent(event) && key === "Enter" && target.tagName === "BUTTON") (target as HTMLElement).click();
  }
}
const click = (id: string) => { $(id).focus(); $(id).click(); };

const added: [string, EventListener][] = [];
/** Loads the page, as a new visit. */
async function visit(address = "/"): Promise<void> {
  for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
  document.body.innerHTML = page.slice(page.indexOf("<body>") + 6, page.indexOf("<script type=\"module\" src=\"/src/main.ts\"></script>\n  </body>"));
  history.replaceState(null, "", address);
  vi.resetModules();
  await import("../src/play");
}
/** A street without anything on it, where only braking lets the dog come closer. */
function emptyStreet(): void {
  vi.doMock("../src/levels/street", () => ({ street: () => ({ id: "chase-1", length: 18_000, solids: [], dotRoute: [] }) }));
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["performance", "requestAnimationFrame", "setTimeout", "Date"] });
  localStorage.clear();
  localStorage.setItem("catour.trained", "1");
  [asked, sent, scores, barks] = [[], [], TOO_GOOD, false];
  vi.stubGlobal("fetch", async (address: string, init: RequestInit) => {
    asked.push(`${init.method ?? "GET"} ${address}`);
    if (init.method !== "POST") return Response.json({ scores });
    const run = JSON.parse(String(init.body)) as (typeof sent)[number];
    sent.push(run);
    // As the real one does, which also counts a chase's points by itself.
    return Response.json({ qualified: true, scores: [...scores, { ...run, score: Math.floor(run.timeMs / 10) }] });
  });
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type: string, listener: unknown) => {
    added.push([type, listener as EventListener]);
    add(type, listener as EventListener);
  });
  await visit();
});
afterEach(() => {
  for (const [type, listener] of added.splice(0)) window.removeEventListener(type, listener);
  vi.doUnmock("../src/levels/street");
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Lets the cat run into things until the dog has it. */
async function getCaught(): Promise<void> {
  await wait(50); // the last picture may still be the one behind the menu
  for (let i = 0; i < 2500 && drawn.state.phase !== "finished"; i++) await wait(16);
  expect([drawn.state.phase, drawn.state.dog]).toEqual(["finished", { gap: 0 }]);
}
/** On the empty street. */
async function brakeUntilCaught(): Promise<void> {
  for (let i = 0; i < 2500 && drawn.state.phase !== "finished"; i++) { press("a"); await wait(16); }
  expect(drawn.state.phase).toBe("finished");
}
async function reachFinish(): Promise<void> {
  await getCaught();
  await wait(1600);
  expect($("finish").hidden).toBe(false);
  await wait(500); // until it takes keys
}

describe("starting a chase", () => {
  it("the button beside Play leads straight to a running chase", async () => {
    click("menu-chase");
    expect([menu(), playing(), text("run")]).toEqual([null, "chase", "Run 1"]);
    await wait(1000);
    expect(drawn.level.id).toBe("chase-1");
    expect(drawn.state.x).toBeGreaterThan(1);
    expect([text("timer"), text("gap")]).toEqual([expect.stringMatching(/^(0\.9|1\.0)\d$/), "8.0"]);
  });
  it("is the next button after Play for the arrows", () => {
    expect(focused()).toBe("menu-main");
    press("ArrowRight");
    expect(focused()).toBe("menu-chase");
    press("Enter");
    expect(playing()).toBe("chase");
  });
  it("every run has another street, and the runs are counted together", async () => {
    const streets = new Set<string>();
    click("menu-chase");
    for (let run = 1; run <= 3; run++) {
      await wait(50);
      expect(text("run")).toBe(`Run ${run}`);
      streets.add(JSON.stringify(drawn.level.solids));
      press("r");
    }
    expect(streets.size).toBe(3);
  });
  it("the street stays the same during a run, also after a pause", async () => {
    click("menu-chase");
    await wait(50);
    const { level } = drawn;
    press("p");
    await wait(100);
    press("p");
    await wait(100);
    expect(drawn.level).toBe(level);
  });
  it("is offered in the start menu, and not while a run is paused", async () => {
    expect($("menu-chase").hidden).toBe(false);
    click("menu-chase");
    await wait(100);
    press("p");
    expect($("menu-chase").hidden).toBe(true);
    click("menu-quit");
    expect($("menu-chase").hidden).toBe(false);
  });
});

describe("somebody new", () => {
  beforeEach(() => { localStorage.clear(); return visit(); });

  it("gets the training first, and after skipping it the chase", () => {
    click("menu-chase");
    expect(playing()).toBe("training");
    click("skip");
    expect([playing(), text("run")]).toEqual(["chase", "Run 1"]);
  });
  it("gets the chase offered first at the end of the training", async () => {
    click("menu-chase");
    for (let i = 0; i < 4000 && menu() === null; i++) {
      const how = text("lesson-how");
      if (!$("lesson").hidden && how) press(how[0]!.toLowerCase());
      await wait(16);
    }
    expect([menu(), focused(), text("menu-text")]).toEqual(["trained", "menu-chase", expect.stringContaining("dog")]);
    expect(text("menu-claw")).toContain("purple"); // what the training has just taught
    press("Enter");
    expect([menu(), playing()]).toEqual([null, "chase"]);
  });
  it("who presses Play is not sent into a chase, although one was wanted before", async () => {
    click("menu-chase");
    await wait(200);
    press("p");
    click("menu-quit");
    click("menu-main");
    click("skip");
    expect(playing()).toBe("run");
  });
});

describe("the address of one level", () => {
  it("?level=chase-1 opens only the chase, again and again", async () => {
    await visit("?level=chase-1");
    expect($("menu-chase").hidden).toBe(true); // Play does the same
    click("menu-main");
    expect([menu(), playing()]).toEqual([null, "chase"]);
    press("p");
    click("menu-quit");
    click("menu-main");
    expect([menu(), playing(), text("run")]).toEqual([null, "chase", "Run 2"]);
  });
  it("another level's address does not offer the chase", async () => {
    await visit("?level=rooftops-1");
    expect($("menu-chase").hidden).toBe(true);
  });
});

describe("the time", () => {
  it("shown at the catch is the one on the finish screen and the one that is saved", async () => {
    scores = [];
    click("menu-chase");
    await getCaught();
    const shown = text("timer")!;
    await wait(2100);
    expect(text("finish-score")).toBe(`Caught after ${shown} s`);
    press("c", "a", "t", "Enter");
    await wait(0);
    expect(sent).toMatchObject([{ initials: "CAT", catches: 0 }]);
    expect((Math.floor(sent[0]!.timeMs / 10) / 100).toFixed(2)).toBe(shown);
  });
  it("is still real time after the game has become faster, and never runs backwards", async () => {
    emptyStreet();
    scores = [];
    await visit();
    click("menu-chase");
    await wait(16);
    const began = performance.now();
    let last = 0;
    for (let i = 0; i < 150; i++) {
      await wait(1000);
      expect(Number(text("timer"))).toBeGreaterThan(last);
      last = Number(text("timer"));
    }
    expect(Math.abs(last - (performance.now() - began) / 1000)).toBeLessThan(0.05);
    expect(drawn.state.tick / 120).toBeGreaterThan(last + 10); // the steps are far ahead of it
    await brakeUntilCaught();
    const shown = text("timer")!;
    await wait(2100);
    expect(text("finish-score")).toBe(`Caught after ${shown} s`);
    press("c", "a", "t", "Enter");
    await wait(0);
    expect((Math.floor(sent[0]!.timeMs / 10) / 100).toFixed(2)).toBe(shown);
  });
  it("stands still in the pause menu and while the page is hidden", async () => {
    click("menu-chase");
    await wait(2000);
    press("p");
    const before = text("timer");
    await wait(20_000);
    expect(text("timer")).toBe(before);
    press("p");
    await wait(100);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    await wait(20_000);
    hidden.mockReturnValue(false);
    expect(menu()).toBe("pause");
    press("Escape"); // reaches the dialog as a key here, and must not count as a second pause
    press("p");
    await wait(100);
    expect(Number(text("timer")) - Number(before)).toBeLessThan(0.3);
  });
});

describe("the dog's distance", () => {
  const show = async (...gaps: number[]) => {
    const { Hud } = await import("../src/ui/hud");
    const { startChase } = await import("../src/game/chase");
    const hud = new Hud({ onRestart() {}, onMute() {}, onMuteKey() {}, onPause() {}, onSkip() {} });
    return gaps.map((gap) => {
      hud.update({ ...startChase(), dog: { gap } });
      return [text("gap"), $("dog").classList.contains("near")];
    });
  };
  it("always has one decimal, looks alarming below 2.5 m, and calm again after that", async () => {
    expect(await show(8, 5.25, 2.5, 2.3, 0.04, 0, 3)).toEqual([
      ["8.0", false], ["5.3", false], ["2.5", false], ["2.3", true], ["0.1", true], ["0.0", true], ["3.0", false],
    ]);
  });
  it("is written only when it changes", async () => {
    emptyStreet();
    await visit();
    click("menu-chase");
    await wait(500);
    let writes = 0;
    const watcher = new MutationObserver((changes) => { writes += changes.length; });
    watcher.observe($("dog"), { subtree: true, childList: true, characterData: true, attributes: true });
    await wait(2000);
    expect(writes).toBe(0);
    press("a");
    await wait(300);
    watcher.disconnect();
    expect(text("gap")).not.toBe("8.0");
    expect(writes).toBeGreaterThan(0);
  });
});

describe("after the catch", () => {
  beforeEach(async () => {
    click("menu-chase");
    await getCaught();
  });

  it("the ending plays for a second and a half before the finish screen comes", async () => {
    await wait(1400);
    expect([$("finish").hidden, asked]).toEqual([true, []]);
    await wait(150);
    expect([$("finish").hidden, asked]).toEqual([false, ["GET /api/levels/chase-1/scores"]]);
  });
  it.each(["p", "hiding the page"])("that moment waits too (%s)", async (how) => {
    await wait(1000);
    if (how === "p") press("p");
    else {
      const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));
      await wait(5000);
      hidden.mockReturnValue(false);
    }
    await wait(5000);
    expect([menu(), $("finish").hidden, drawn.seconds]).toEqual(["pause", true, 0]);
    press("p");
    await wait(300);
    expect([menu(), $("finish").hidden]).toEqual([null, true]);
    await wait(300);
    expect($("finish").hidden).toBe(false);
  });
  it.each(["R", "the button", "the pause menu", "Main menu", "Training"])("%s goes to the finish screen at once, so that a run for the top 5 is not lost", async (how) => {
    scores = [];
    await wait(700);
    if (how === "R") press("r");
    else if (how === "the button") click("restart");
    else {
      press("Escape");
      expect(menu()).toBe("pause");
      click(how === "Main menu" ? "menu-quit" : how === "Training" ? "menu-train" : "menu-restart");
    }
    expect([menu(), playing(), text("run"), $("finish").hidden]).toEqual([null, "chase", "Run 1", false]);
    await wait(500);
    expect([$("finish").dataset.phase, asked]).toEqual(["entering", ["GET /api/levels/chase-1/scores"]]);
    // The moment is over: it does not open the screen a second time.
    press("Escape");
    await wait(500);
    press("r");
    await wait(2500);
    expect([playing(), text("run"), $("finish").hidden]).toEqual(["chase", "Run 2", true]);
  });
});

it("the ending of the next chase is as long as that of the first", async () => {
  click("menu-chase");
  await reachFinish();
  press("r");
  await getCaught();
  await wait(1400);
  expect($("finish").hidden).toBe(true);
  await wait(150);
  expect($("finish").hidden).toBe(false);
});

describe("the barks of the ending", () => {
  it("are heard when they are seen, but not in the pause menu or behind the finish screen", async () => {
    click("menu-chase");
    await getCaught();
    const { Sounds } = await import("../src/audio/sfx");
    const heard = vi.spyOn(Sounds.prototype, "play");
    await wait(500);
    expect(heard).not.toHaveBeenCalled();
    barks = true;
    await wait(17);
    barks = false;
    await wait(100);
    expect(heard.mock.calls).toEqual([["bark"]]);
    barks = true;
    press("p");
    await wait(500);
    expect(heard).toHaveBeenCalledTimes(1);
    barks = false;
    press("p");
    await wait(1000);
    expect($("finish").hidden).toBe(false);
    barks = true;
    await wait(500);
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe("what a chaser has to know", () => {
  const help = () => $("menu-moves").textContent;
  it.each(["a street that slows the cat down", "any street"])("is said at the start of the first chase of a visit, for some seconds: %s", async (which) => {
    if (which !== "any street") {
      vi.doMock("../src/levels/street", () => ({ street: () => ({ id: "chase-1", length: 18_000, solids: [6, 14].map((x) => ({ x, y: 0, w: 1, h: 0.6 })), dotRoute: [] }) }));
      await visit();
    }
    click("menu-chase");
    await wait(500);
    expect([$("lesson").hidden, text("lesson-title")]).toEqual([false, expect.stringMatching(/mistake.*dog.*sprint/i)]);
    await wait(4500);
    if (which !== "any street") expect(drawn.state.phase).not.toBe("finished");
    expect($("lesson").hidden).toBe(true);
    press("r");
    await wait(500);
    expect($("lesson").hidden).toBe(true);
  });
  it("makes way for the ending of a very short chase", async () => {
    vi.doMock("../src/levels/street", () => ({ street: () => ({ id: "chase-1", length: 18_000, solids: [{ x: 3, y: 0, w: 3, h: 40 }], dotRoute: [] }) }));
    await visit();
    click("menu-chase");
    await getCaught();
    await wait(50);
    expect(Number(text("timer"))).toBeLessThan(4.4);
    expect([$("finish").hidden, $("lesson").hidden]).toEqual([true, true]);
  });
  it("is said in its pause menu, without the purple things that no street has", async () => {
    click("menu-chase");
    await wait(300);
    press("p");
    expect([menu(), text("menu-text")]).toEqual(["pause", expect.stringMatching(/mistake.*dog.*sprint/i)]);
    expect(help()).toContain("brake");
    expect(help()).not.toContain("purple");
    click("menu-quit");
    expect(help()).toContain("purple");
  });
  it("is not said in a level or its pause menu", async () => {
    await visit("?level=rooftops-1");
    click("menu-main");
    await wait(300);
    expect($("lesson").hidden).toBe(true);
    press("p");
    expect([menu(), text("menu-text")]).toEqual(["pause", ""]);
    expect(help()).toContain("purple");
  });
});

describe("the finish screen", () => {
  it("tells the time and nothing about points, catches or a next level", async () => {
    click("menu-chase");
    await reachFinish();
    press("r");
    await reachFinish();
    expect(text("finish-score")).toMatch(/^Caught after \d+\.\d\d s$/);
    expect([$("finish-details").hidden, $("finish-next").hidden]).toEqual([true, true]);
    expect(text("finish-runs")).toContain("2 runs this session");
    const { level } = drawn;
    press("n");
    await wait(100);
    expect([$("finish").hidden, drawn.level, text("run")]).toEqual([false, level, "Run 2"]);
  });
  it("the list is in seconds, and so is what was missing", async () => {
    click("menu-chase");
    await reachFinish();
    const mine = Math.round(parseFloat(text("finish-score")!.slice("Caught after ".length)) * 100);
    press("r");
    // Whatever the next street brings, it is compared with the run before it.
    scores = list(59_000, 58_000, 57_000, 56_000, 50_000 + mine);
    await reachFinish();
    const second = Math.round(parseFloat(text("finish-score")!.slice("Caught after ".length)) * 100);
    expect([...$("scores").children].map((row) => row.lastElementChild!.textContent)).toEqual([
      "590.00 s", "580.00 s", "570.00 s", "560.00 s", `${(500 + mine / 100).toFixed(2)} s`,
    ]);
    expect(text("finish-message")).toBe(`${((50_000 + mine - second + 1) / 100).toFixed(2)} s more for the top 5`);
  });
  it("asks for initials in the top 5, is busy meanwhile, and saves to the chase's own list", async () => {
    scores = list(59_000, 58_000);
    click("menu-chase");
    await reachFinish();
    press("r", "p", "n");
    click("restart");
    click("finish");
    expect([phase(), menu(), text("initials-slots"), text("run")]).toEqual(["entering", null, "RPN", "Run 1"]);
    const mine = text("finish-score")!.slice("Caught after ".length);
    press("Enter");
    await wait(500);
    expect(asked).toEqual(["GET /api/levels/chase-1/scores", "POST /api/levels/chase-1/scores"]);
    expect([phase(), document.querySelector("#scores .mine")?.textContent]).toEqual(["list", `3RPN${mine}`]);
    click("finish"); // a tap beside the buttons
    expect([$("finish").hidden, playing(), text("run")]).toEqual([true, "chase", "Run 2"]);
  });
  it("Escape leads to the main menu", async () => {
    click("menu-chase");
    await reachFinish();
    press("Escape");
    expect([menu(), $("finish").hidden]).toEqual(["start", true]);
  });
});

describe("levels after a chase", () => {
  it("are what Play starts again, with their own texts, and the last one is still remembered", async () => {
    localStorage.setItem("catour.level", "rooftops-1");
    await visit();
    click("menu-chase");
    await reachFinish();
    click("finish-menu");
    asked = [];
    scores = list(20_000, 20_000, 20_000, 20_000, 20_000);
    click("menu-main");
    expect([menu(), localStorage.getItem("catour.level")]).toEqual(["levels", "rooftops-1"]);
    expect(document.activeElement!.textContent).toMatch(/^Rooftops/);
    await wait(400);
    press("Enter");
    expect([playing(), text("run")]).toEqual(["run", "Run 1"]);
    for (let i = 0; i < 150 && $("finish").hidden; i++) await wait(1000);
    const points = Number(/^(\d+) points$/.exec(text("finish-score")!)![1]);
    expect(asked).toEqual(["GET /api/levels/rooftops-1/scores"]);
    expect([$("finish-details").hidden, $("finish-next").hidden, text("finish-runs")]).toEqual([false, false, "Rooftops · 1 run this session"]);
    expect(text("finish-message")).toBe(`${20_001 - points} more points for the top 5`);
    expect($("scores").firstElementChild!.lastElementChild!.textContent).toBe("20000");
    // The steps of a level are its time, also after a chase.
    expect(Number.parseFloat(text("finish-time")!)).toBeCloseTo(drawn.state.tick / 120, 1);
  });
});

it("?fps measures a chase", async () => {
  await visit("?fps");
  click("menu-chase");
  await getCaught();
  await wait(100);
  expect(Math.abs(Number(/(\d+) frames/.exec(text("fps")!)![1]) - (Number(text("timer")) * 1000) / 16)).toBeLessThan(5);
});
