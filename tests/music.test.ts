import { describe, expect, it } from "vitest";
import { Music, pitch, TUNES } from "../src/audio/music";

const { song: SONG, step: STEP } = TUNES.chase;
const CALM = TUNES.calm;
const newMusic = () => new Music(TUNES.chase);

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
it("the song is whole bars, never silent for a beat, and no note is held into the next loop", () => {
  expect(SONG.length % 16).toBe(0);
  for (let beat = 0; beat < SONG.length; beat += 4) expect(SONG.slice(beat, beat + 4).flat().length).toBeGreaterThan(0);
  const heard = listen(newMusic(), every(16, 0, 1));
  const step = heard[1]!.at - heard[0]!.at;
  SONG.forEach((voices, i) => {
    for (const { hold, length } of voices) if (hold) expect(length).toBeLessThanOrEqual((SONG.length - i) * step + 1e-9);
  });
});

it("the brass tune fills its bars without gaps, one note at a time", () => {
  const starts = SONG.flatMap((voices, i) => voices.filter((v) => v.hold).map((v) => ({ i, steps: v.length / STEP })));
  expect(starts.length).toBeGreaterThan(20);
  const ends = new Map(starts.map(({ i, steps }) => [i, i + steps]));
  const at = [...ends.keys()];
  at.slice(1).forEach((next, n) => expect(ends.get(at[n]!)).toBeCloseTo(next, 6));
});

describe("keeping time", () => {
  it("plays every step in order, evenly, and loops without a gap", () => {
    const heard = listen(newMusic(), every(16, 0, 80));
    const steps = SONG.length;
    expect(heard.length).toBeGreaterThan(steps * 2);
    heard.forEach(({ step }, i) => expect(step).toBe(i % steps));
    const step = heard[1]!.at - heard[0]!.at;
    for (const gap of gaps(heard)) expect(gap).toBeCloseTo(step, 6);
  });
  it("sounds the same on a slow phone as on a fast screen", () => {
    const at = (ms: number) => listen(newMusic(), every(ms, 0, 20)).slice(0, 60).map((h) => h.at);
    expect(at(100)).toEqual(at(7));
  });
  it("never asks for a note in the past", () => {
    for (const { at, asked } of listen(newMusic(), every(100, 0, 20))) expect(at).toBeGreaterThanOrEqual(asked);
  });
  it("after a pause goes on where it stopped, without a burst of missed notes", () => {
    const music = newMusic();
    const before = listen(music, every(16, 0, 5));
    const after = listen(music, every(16, 60, 61));
    expect(after[0]!.step).toBe(before.at(-1)!.step + 1);
    expect(after[0]!.at).toBeGreaterThanOrEqual(60);
    expect(after.length).toBeLessThan(15); // about ten a second
  });
  it("stops soon after the game stops asking", () => {
    expect(listen(newMusic(), every(16, 0, 5)).at(-1)!.at).toBeLessThan(5.5);
  });
});

describe("the calm tune of the menus", () => {
  const all = CALM.song.flat();
  it("is much slower and thinner than the chase, without drums, brass or strings", () => {
    const perSecond = ({ song, step }: typeof CALM) => song.flat().length / (song.length * step);
    expect(perSecond(CALM)).toBeLessThan(perSecond(TUNES.chase) / 4);
    for (const { wave } of all) expect(["sine", "triangle"]).toContain(wave);
  });
  it("plays the tune of the chase, note for note", () => {
    // In the chase, a second horn plays the same an octave lower, right after each note.
    const held = (song: typeof SONG) => song.flatMap((voices) => voices.filter((v) => v.hold)).map((v) => v.from);
    expect(held(CALM.song)).toEqual(held(SONG).filter((_, i) => i % 2 === 0));
  });
  it("loops without a held note running into the next round, and is never silent for long", () => {
    CALM.song.forEach((voices, i) => {
      for (const { hold, length } of voices) if (hold) expect(length).toBeLessThanOrEqual((CALM.song.length - i) * CALM.step + 1e-9);
    });
    for (let i = 0; i < CALM.song.length; i += 2) expect(CALM.song.slice(i, i + 2).flat().length).toBeGreaterThan(0);
  });
  it("keeps its own time", () => {
    for (const gap of gaps(listen(new Music(CALM), every(16, 0, 40)))) expect(gap).toBeCloseTo(CALM.step, 6);
  });
});
