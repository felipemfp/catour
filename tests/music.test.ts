import { describe, expect, it } from "vitest";
import { Music, pitch, SONG } from "../src/audio/music";

/** Runs the music for a while with frames at the given times; returns what was started, and when. */
function listen(music: Music, frames: number[]) {
  const heard: { step: number; at: number; asked: number }[] = [];
  for (const now of frames) music.keepUp(now, (step, at) => heard.push({ step, at, asked: now }));
  return heard;
}
const every = (ms: number, from: number, to: number) => {
  const times = [];
  for (let t = from; t < to; t += ms / 1000) times.push(t);
  return times;
};
const gaps = (heard: { at: number }[]) => heard.slice(1).map((h, i) => h.at - heard[i]!.at);

it("notes have their usual pitch", () => {
  expect(pitch("A4")).toBe(440);
  expect(pitch("C4")).toBeCloseTo(261.63, 2);
  expect(pitch("G#2")).toBeCloseTo(103.83, 2);
  expect(() => pitch("H4")).toThrow();
});
it("every part of the song is equally long, in whole bars", () => {
  const lengths = Object.values(SONG).map((part) => part.length);
  expect(new Set(lengths).size).toBe(1);
  expect(lengths[0]! % 8).toBe(0);
});

describe("keeping time", () => {
  it("plays every step in order, in an even swing, and loops without a gap", () => {
    const heard = listen(new Music(), every(16, 0, 70));
    const steps = SONG.bass.length;
    expect(heard.length).toBeGreaterThan(steps * 2);
    heard.forEach(({ step }, i) => expect(step).toBe(i % steps));
    const beat = heard[2]!.at - heard[0]!.at;
    gaps(heard).forEach((gap, i) => expect(gap).toBeCloseTo((beat * (i % 2 ? 1 : 2)) / 3, 6));
  });
  it("sounds the same on a slow phone as on a fast screen", () => {
    const at = (ms: number) => listen(new Music(), every(ms, 0, 20)).slice(0, 60).map((h) => h.at);
    expect(at(100)).toEqual(at(7));
  });
  it("never asks for a note in the past", () => {
    for (const { at, asked } of listen(new Music(), every(100, 0, 20))) expect(at).toBeGreaterThanOrEqual(asked);
  });
  it("after a pause goes on where it stopped, without a burst of missed notes", () => {
    const music = new Music();
    const before = listen(music, every(16, 0, 5));
    const after = listen(music, every(16, 60, 61));
    expect(after[0]!.step).toBe(before.at(-1)!.step + 1);
    expect(after[0]!.at).toBeGreaterThanOrEqual(60);
    expect(after.length).toBeLessThan(8);
  });
  it("stops soon after the game stops asking", () => {
    expect(listen(new Music(), every(16, 0, 5)).at(-1)!.at).toBeLessThan(5.5);
  });
});
