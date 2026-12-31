// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { ticksAt } from "../src/game/pace";
import { FpsReadout, FrameMeter, tellFreezes } from "../src/ui/fps";

const still = { tick: 0, x: 0 };
function measure(gaps: number[], work = 1) {
  const meter = new FrameMeter();
  let now = 1000;
  meter.frame(now, work, still);
  for (const gap of gaps) meter.frame((now += gap), work, still);
  return meter.summary();
}
const times = (n: number, gap: number) => Array<number>(n).fill(gap);

describe("measuring frames", () => {
  it("a steady 60 per second has no late frames, however inexact the clock", () => {
    expect(measure(times(600, 1000 / 60))).toMatchObject({ frames: 600, fps: 60, late: 0, slowest: 16.7 });
    expect(measure(Array.from({ length: 300 }, (_, i) => (i % 3 ? 17 : 16))).late).toBe(0);
    expect(measure(Array.from({ length: 300 }, (_, i) => 16.7 + (i % 2 ? 1 : -1))).late).toBe(0);
  });
  it.each([60, 90, 120, 144])("a frame that misses its turn on a %i Hz screen is late", (hertz) => {
    expect(measure([...times(94, 1000 / hertz), ...times(6, 1800 / hertz)]).late).toBe(6);
  });
  it("says so when most frames are late", () => {
    expect(measure([...times(30, 16.7), ...times(70, 33.4)]).late).toBe(70);
  });
  it("never rounds late frames down to none", () => {
    expect(measure([...times(9999, 16.7), 33.4]).late).toBeGreaterThan(0);
  });
  it("reports the time that 95% of the frames stay within, and the slowest", () => {
    const { p95, slowest } = measure([...times(90, 16.7), ...times(9, 33.4), 250]);
    expect([p95, slowest]).toEqual([33.4, 250]);
  });
  it("reports how much of a frame the game itself needs", () => {
    expect(measure(times(100, 16.7), 4.2).work).toBeCloseTo(4.2, 1);
  });
  it("a pause is not a slow frame", () => {
    const meter = new FrameMeter();
    meter.frame(0, 1, still);
    meter.frame(16, 1, still);
    meter.pause();
    meter.frame(60_000, 1, still);
    meter.frame(60_016, 1, still);
    expect(meter.summary()).toMatchObject({ frames: 2, slowest: 16, freezes: [] });
  });
  it("has nothing to say before the second frame", () => {
    expect(measure([])).toMatchObject({ frames: 0, fps: 0, late: 0, freezes: [] });
  });
});

describe("freezes", () => {
  it("says when and where each one began, how long it was, and how much of it was the frame before it", () => {
    const meter = new FrameMeter();
    meter.frame(5000, 2, { tick: 0, x: 0 });
    meter.frame(5100, 3, { tick: 12, x: 1 }); // 100 ms is not a freeze yet
    meter.frame(5400, 90, { tick: 24, x: 7 }); // 300 ms, after a frame that took 3
    meter.pause();
    meter.frame(90_000, 4, { tick: 48, x: 8 });
    meter.frame(90_150, 1, { tick: 60, x: 9 }); // 150 ms, after a frame that took 4
    expect(meter.summary().freezes).toEqual([
      { from: 5100, to: 5400, at: 0.1, x: 1, game: 3 },
      { from: 90_000, to: 90_150, at: 0.4, x: 8, game: 4 },
    ]);
  });
  it("in a chase, which gets faster, still says the time on the screen", () => {
    const meter = new FrameMeter();
    meter.frame(0, 2, { tick: ticksAt(150), x: 1100, dog: { gap: 4 } });
    meter.frame(300, 2, { tick: ticksAt(150.1), x: 1101, dog: { gap: 4 } });
    expect(meter.summary().freezes[0]!.at).toBeCloseTo(150, 1);
  });
  const freeze = (at: number, ms: number, game = 2) => ({ from: at * 1000, to: at * 1000 + ms, at, x: at * 6, game });

  it("tells the game, the page and neither apart", () => {
    const busy = [{ startTime: 10_010, duration: 340 }, { startTime: 20_000, duration: 55 }, { startTime: 29_900, duration: 500 }];
    expect(tellFreezes([freeze(10, 366), freeze(20, 150, 50), freeze(30, 200, 190), freeze(40, 120)], busy)).toBe(
      "4 freezes: 10.0 s, 60 m: 366 ms (game 2, page 340) · 20.0 s, 120 m: 150 ms (game 50, page 55) · " +
      "30.0 s, 180 m: 200 ms (game 190, page 200) · 40.0 s, 240 m: 120 ms (game 2, page 0)",
    );
  });
  it("shows the longest four, in the order they came", () => {
    const text = tellFreezes([freeze(1, 110), freeze(2, 500), freeze(3, 120), freeze(4, 130), freeze(5, 400), freeze(6, 105)], []);
    expect(text).toMatch(/^6 freezes, the longest: /);
    expect([...text.matchAll(/(\d+) ms/g)].map((m) => m[1])).toEqual(["500", "120", "130", "400"]);
  });
  it("does not claim to know the page where the browser does not tell", () => {
    expect(tellFreezes([freeze(1, 110)], null)).toBe("1 freeze: 1.0 s, 6 m: 110 ms (game 2)");
  });
  it("says so when there was none", () => expect(tellFreezes([], [])).toBe("no freezes"));
});

describe("the readout and the browser's own record", () => {
  afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ""; });
  /** A browser that knows these kinds of entries, and hands them over only to who asked for that kind. */
  function browser(...types: string[]) {
    const asked = new Map<string, (list: { getEntries(): object[] }) => void>();
    vi.stubGlobal("PerformanceObserver", class {
      static supportedEntryTypes = types;
      constructor(private callback: (list: { getEntries(): object[] }) => void) {}
      observe({ type }: { type: string }) { asked.set(type, this.callback); }
    });
    return (type: string, startTime: number, duration: number) => asked.get(type)?.({ getEntries: () => [{ startTime, duration }] });
  }
  const text = () => document.getElementById("fps")!.firstChild!.textContent;
  const readout = () => new FpsReadout({ width: 10, height: 5 } as HTMLCanvasElement);

  it("a task that is reported after the last frame still counts, but only a real task", () => {
    const report = browser("longtask", "long-animation-frame");
    const fps = readout();
    fps.frame(1000, 2, still, false);
    fps.frame(1300, 2, still, true);
    report("long-animation-frame", 1000, 299); // this one counts waiting for the graphics as well
    expect(text()).toContain("300 ms (game 2, page 0)");
    report("longtask", 1010, 200);
    expect(text()).toContain("300 ms (game 2, page 200)");
  });
  it("during a run it writes twice a second at most, whatever the browser reports", () => {
    const report = browser("longtask");
    const fps = readout();
    fps.frame(1000, 2, still, false);
    fps.frame(1300, 2, still, false);
    const before = text();
    report("longtask", 1010, 200);
    expect(text()).toBe(before);
    fps.frame(1900, 2, still, false);
    expect(text()).toContain("page 200");
  });
  it("a new run starts without the freezes of the last one", () => {
    browser("longtask");
    const fps = readout();
    fps.frame(1000, 2, still, false);
    fps.frame(1300, 2, still, true);
    fps.restart();
    fps.frame(3000, 2, still, false);
    fps.frame(3016, 2, still, true);
    expect(text()).toBe("no freezes");
  });
  it("works in a browser without such a record", () => {
    browser("paint");
    const fps = readout();
    fps.frame(1000, 2, still, false);
    fps.frame(1300, 2, still, true);
    expect(text()).toBe("1 freeze: 0.0 s, 0 m: 300 ms (game 2)");
  });
});
