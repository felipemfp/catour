import { expect, it } from "vitest";
import { Sharpness } from "../src/render/sharpness";

const REFRESH = 1000 / 60;
/** Plays `seconds` on a machine: `gap` says how long a frame takes at a sharpness. Returns the sharpness at each moment. */
function play(sharpness: Sharpness, seconds: number, gap: (most: number, frame: number) => number) {
  const seen: { at: number; most: number }[] = [];
  let now = 0;
  for (let i = 0; now < seconds * 1000; i++) {
    sharpness.frame(now);
    seen.push({ at: now / 1000, most: sharpness.most });
    now += gap(sharpness.most, i);
  }
  return seen;
}
/** A 60 Hz screen: a frame that is not ready waits for the next refresh. `ms` is the time at 2 pixels per CSS pixel, and grows with the pixels. */
const slowed = (ms: number) => (most: number, i: number) => {
  const work = ms * (most / 2) ** 2 * (0.85 + 0.3 * ((i * 7) % 10) / 10);
  return Math.max(1, Math.ceil(work / REFRESH)) * REFRESH;
};

it("starts at 2 pixels per CSS pixel and stays there on a smooth machine", () => {
  const seen = play(new Sharpness(), 90, (_, i) => REFRESH + (i % 2 ? 0.8 : -0.8)); // timers are never exact
  expect(new Set(seen.map((s) => s.most))).toEqual(new Set([2]));
});
it.each([120, 144])("a %i Hz screen that shows every second frame is smooth as well", (hertz) => {
  const seen = play(new Sharpness(), 60, () => 2000 / hertz);
  expect(seen.at(-1)!.most).toBe(2);
});
it.each([[16.5, "a few frames late, as on a MacBook Air of 2020"], [22, "every frame late"], [45, "three times too slow"]])(
  "a machine that needs %d ms (%s) soon gets fewer pixels, keeps up, and stays there", (ms) => {
    const sharpness = new Sharpness();
    const seen = play(sharpness, 60, slowed(ms));
    const settled = seen.at(-1)!.most;
    expect(settled).toBeLessThan(2);
    const since = seen.find((s) => s.most === settled)!.at;
    expect(since).toBeLessThan(6);
    expect(seen.filter((s) => s.at > since).every((s) => s.most === settled)).toBe(true);
    if (ms < 45) expect(slowed(ms)(settled, 9)).toBeCloseTo(REFRESH);
  });
it("does not give up more than needed", () => {
  expect(play(new Sharpness(), 60, slowed(22)).at(-1)!.most).toBe(1.5);
});
it("now and then a slow frame, even a very slow one, changes nothing", () => {
  const seen = play(new Sharpness(), 90, (_, i) => (i % 40 === 20 ? 2 * REFRESH : i % 500 === 60 ? 480 : REFRESH));
  expect(new Set(seen.map((s) => s.most))).toEqual(new Set([2]));
});
it("a device that is held at 30 frames a second gets its sharpness back, for good", () => {
  const seen = play(new Sharpness(), 120, () => 2 * REFRESH);
  const back = seen.findIndex((s, i) => i > 0 && s.most === 2 && seen[i - 1]!.most < 2);
  expect(seen[back]!.at).toBeLessThan(15);
  expect(seen.slice(back).every((s) => s.most === 2)).toBe(true);
});
it("the time away does not count", () => {
  const sharpness = new Sharpness();
  let now = 0;
  for (let i = 0; i < 400; i++) {
    sharpness.frame((now += REFRESH));
    if (i % 5) continue;
    sharpness.pause();
    now += 5000;
  }
  expect(sharpness.most).toBe(2);
});
