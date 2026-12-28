import { describe, expect, it } from "vitest";
import { FrameMeter } from "../src/ui/fps";

function measure(gaps: number[], work = 1) {
  const meter = new FrameMeter();
  let now = 1000;
  meter.frame(now, work);
  for (const gap of gaps) meter.frame((now += gap), work);
  return meter.summary();
}
const times = (n: number, gap: number) => Array<number>(n).fill(gap);

describe("measuring frames", () => {
  it("a steady 60 per second passes, although a frame takes a little over 16.6 ms", () => {
    expect(measure(times(600, 1000 / 60))).toMatchObject({ frames: 600, fps: 60, smooth: 100, slowest: 16.7 });
  });
  it("counts whole-millisecond clocks, which alternate between 16 and 17, as smooth", () => {
    expect(measure(Array.from({ length: 300 }, (_, i) => (i % 3 ? 17 : 16))).smooth).toBe(100);
  });
  it("a frame of 17.5 ms is late", () => {
    expect(measure(times(100, 17.5)).smooth).toBe(0);
  });
  it("6 slow frames in 100 miss the target of 95%, 5 meet it", () => {
    expect(measure([...times(94, 16.7), ...times(6, 33.4)]).smooth).toBe(94);
    expect(measure([...times(95, 16.7), ...times(5, 33.4)]).smooth).toBe(95);
  });
  it("never rounds a miss up to the target", () => {
    expect(measure([...times(9499, 16.7), ...times(501, 33.4)]).smooth).toBeLessThan(95);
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
    meter.frame(0, 1);
    meter.frame(16, 1);
    meter.pause();
    meter.frame(60_000, 1);
    meter.frame(60_016, 1);
    expect(meter.summary()).toMatchObject({ frames: 2, slowest: 16 });
  });
  it("has nothing to say before the second frame", () => {
    expect(measure([])).toMatchObject({ frames: 0, fps: 0, smooth: 0 });
  });
});
