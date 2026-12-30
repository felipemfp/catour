import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Sounds, soundsFor, type Sound } from "../src/audio/sfx";
import { playVoices } from "../src/audio/synth";
import type { Level, SimState } from "../src/game/types";
import { apartment } from "../src/levels/apartment";
import { startChase } from "../src/game/chase";
import { street } from "../src/levels/street";
import { level, play } from "./helpers";
import { flee } from "./runner";
import { playLevel } from "./player";

const heard = (states: SimState[]): Sound[] => states.slice(1).flatMap((s, i) => soundsFor(states[i]!, s));
const box = (x: number, w: number, h: number) => ({ x, y: 0, w, h });

describe("which sounds a run makes", () => {
  it("running makes none until the finish", () => {
    expect(heard(play(level(10)).states)).toEqual(["finish"]);
  });
  it("slipping, sprinting and braking make none", () => {
    const cues = [{ x: 3, move: "slip" as const }, { x: 9, move: "claw" as const }, { x: 14, move: "pounce" as const }];
    expect(heard(play(level(30), cues).states)).toEqual(["finish"]);
  });
  it("a leap and its landing", () => {
    expect(heard(play(level(20), [{ x: 3, move: "leap" }]).states)).toEqual(["leap", "land", "finish"]);
  });
  it("a leap out of a sprint", () => {
    const cues = [{ x: 3, move: "pounce" as const }, { x: 4, move: "leap" as const, phase: "pounce" as const }];
    expect(heard(play(level(30), cues).states)).toEqual(["leap", "land", "finish"]);
  });
  it("a leap just past an edge", () => {
    const { states } = play(level(30, box(10, 4, 0.6)), [{ x: 8, move: "leap" }, { x: 14.1, move: "leap", phase: "air" }]);
    expect(heard(states)).toEqual(["leap", "land", "leap", "land", "finish"]);
  });
  it("dropping early lands once, without a second leap", () => {
    const { states } = play(level(30), [{ x: 3, move: "leap" }, { x: 4, move: "slip", phase: "air" }]);
    expect(heard(states)).toEqual(["leap", "land", "finish"]);
  });
  it("a kick off a wall is a leap", () => {
    const { states } = play(level(30, box(12, 3, 2.2)), [{ x: 9.8, move: "leap" }, { x: 10, move: "leap", phase: "wall" }]);
    expect(heard(states).slice(0, 2)).toEqual(["leap", "leap"]);
  });
  it("running into something stumbles once, without a landing", () => {
    const sounds = heard(play(level(20, box(8, 1, 0.5))).states);
    expect(sounds.filter((s) => s === "stumble")).toHaveLength(1);
    expect(sounds).not.toContain("leap");
  });
  it("falling off a wall ends in a fall, not in a bump or a landing", () => {
    const { states } = play(level(30, box(12, 3, 2.2)), [{ x: 9.8, move: "leap" }]);
    const sounds = heard(states);
    expect(sounds.slice(0, 2)).toEqual(["leap", "fall"]);
    expect(sounds).not.toContain("stumble");
  });
  it("leaping over the finish line does not land", () => {
    expect(heard(play(level(6), [{ x: 4, move: "leap" }]).states)).toEqual(["leap", "finish"]);
  });
  it("every catch, and no more", () => {
    const { states, end, stumbles } = playLevel(apartment as Level, { chases: true });
    const sounds = heard(states);
    const count = (sound: Sound) => sounds.filter((s) => s === sound).length;
    expect(end.dot.catches).toBeGreaterThan(5);
    expect([count("catch"), count("stumble") + count("fall"), count("finish")]).toEqual([end.dot.catches, stumbles, 1]);
  });
});

describe("which sounds a chase makes", () => {
  const at = (gap: number, more: Partial<SimState> = {}): SimState => ({ ...startChase(), dog: { gap }, ...more });
  it("the dog barks once each time it gets clearly nearer, and not while it falls back", () => {
    const closing = [8, 6, 5.1, 4.9, 4, 3.1, 2.9, 2, 1.6, 1.4, 0.5].map((gap) => at(gap));
    expect(heard(closing)).toEqual(["bark", "bark", "bark"]);
    expect(heard([...closing].reverse())).toEqual([]);
  });
  it("being caught is barks, not the tune of a finish", () => {
    expect(heard([at(0.1), at(0, { phase: "finished" })])).toEqual(["caught"]);
  });
  it("a whole chase of a cat that does nothing: barks, bumps, and one end", () => {
    const { states } = flee(street(1), { misses: 1, sprints: false });
    const sounds = heard(states);
    expect(sounds.filter((s) => s === "bark").length).toBeGreaterThanOrEqual(3);
    expect(sounds.filter((s) => s === "caught")).toHaveLength(1);
    expect(sounds.at(-1)).toBe("caught");
    expect(sounds).not.toContain("finish");
  });
});

/** As much of a browser's audio as the game uses. */
class FakeContext {
  static made: FakeContext[] = [];
  static allowed = true;
  state: string = "suspended";
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  started = 0;
  stops: number[] = [];
  buffers: unknown[] = [];
  clips: { buffer: unknown; to: unknown; at: number | undefined }[] = [];
  async decodeAudioData(data: ArrayBuffer) { return { clip: new TextDecoder().decode(data) }; }
  filters: { type: string; frequency: ReturnType<typeof param>; to: unknown }[] = [];
  gains: { gain: ReturnType<typeof param>; to: unknown }[] = [];
  constructor() { FakeContext.made.push(this); }
  async resume() {
    if (!FakeContext.allowed) throw new Error("not allowed");
    this.state = "running";
  }
  createGain() { const g = { gain: param(), to: null as unknown, connect: (to: unknown) => (g.to = to) }; this.gains.push(g); return g; }
  createOscillator() { return { ...this.source(), type: "", frequency: param() }; }
  createBufferSource() {
    const node = { ...this.source(), buffer: null as unknown, connect: (to: unknown) => (node.to = to), to: null as unknown, start: (at?: number) => {
      this.started++;
      if ((node.buffer as { clip?: string } | null)?.clip) this.clips.push({ buffer: node.buffer, to: node.to, at });
    } };
    return node;
  }
  createBiquadFilter() { const f = { type: "", frequency: param(), to: null as unknown, connect: (to: unknown) => (f.to = to) }; this.filters.push(f); return f; }
  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  private source() { return { connect: (to: unknown) => to, start: () => { this.started++; }, stop: (at: number) => void this.stops.push(at) }; }
}
/** Remembers its changes, and takes the value of the last one. */
const param = () => {
  const changes: { value: number; at: number }[] = [];
  const change = (value: number, at: number) => { changes.push({ value, at }); self.value = value; };
  const self = { value: 1, changes, setValueAtTime: change, linearRampToValueAtTime: change, exponentialRampToValueAtTime: change, setTargetAtTime: change, cancelScheduledValues: () => {} };
  return self;
};

describe("playing them", () => {
  let page: EventTarget;
  let stored: Map<string, string>;
  const storage = { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) };
  const context = () => FakeContext.made[0]!;
  const act = async (type: string) => { page.dispatchEvent(new Event(type)); await Promise.resolve(); };
  type Gain = FakeContext["gains"][number];
  /** The volume of everything between a node and the speaker. */
  const volume = (from: unknown = context().gains[1]): number => {
    const filter = context().filters.find((f) => f === from);
    if (filter) return volume(filter.to);
    const gain = context().gains.find((g) => g === from);
    if (!gain) return from === context().destination ? 1 : NaN;
    return gain.gain.value * volume(gain.to);
  };
  /** The volumes at which the notes made by `act` are heard. */
  const played = (act: () => void) => {
    const before = context().gains.length;
    act();
    return context().gains.slice(before).map((g: Gain) => volume(g.to));
  };

  beforeEach(() => {
    page = new EventTarget();
    stored = new Map();
    FakeContext.made = [];
    FakeContext.allowed = true;
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("fetch", async (address: string) => new Response(address));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("nothing is created or played before the player does something", () => {
    new Sounds(page).play("leap");
    expect(FakeContext.made).toHaveLength(0);
  });
  // Touch: the browser accepts the end of a touch, not its start. Mouse and keyboard: the start.
  it.each(["pointerdown", "pointerup", "touchend", "keydown", "click"])("%s starts the sound", async (type) => {
    const sounds = new Sounds(page);
    await act(type);
    sounds.play("leap");
    expect(context().started).toBeGreaterThan(0);
  });
  it("uses one audio context, and wakes it again after a phone call", async () => {
    const sounds = new Sounds(page);
    await act("pointerup");
    context().state = "interrupted";
    sounds.play("leap");
    expect(context().started).toBe(0);
    await act("pointerup");
    sounds.play("leap");
    expect([FakeContext.made.length, context().started > 0]).toEqual([1, true]);
  });
  it("sounds missed while the browser refuses are dropped, not saved up", async () => {
    FakeContext.allowed = false;
    const sounds = new Sounds(page);
    await act("pointerdown");
    sounds.play("finish");
    FakeContext.allowed = true;
    await act("pointerup");
    expect(context().started).toBe(0);
  });
  it.each<Sound>(["leap", "land", "stumble", "fall", "catch", "finish"])("%s starts at once, without clicks or distortion", async (sound) => {
    const sounds = new Sounds(page);
    await act("keydown");
    const before = context().gains.length;
    context().currentTime = 5;
    sounds.play(sound);
    const voices = context().gains.slice(before).map((g) => g.gain.changes);
    expect(Math.min(...voices.map((v) => v[0]!.at))).toBe(5);
    for (const [start, top, end] of voices) {
      expect(start!.value).toBe(0);
      expect(top!.at - start!.at).toBeGreaterThanOrEqual(0.003);
      expect(end!.value).toBeLessThan(0.001);
    }
    const loudest = voices.reduce((sum, v) => sum + v[1]!.value, 0) * volume();
    expect(loudest).toBeGreaterThan(0.3); // well above any note of the music
    expect(context().stops).toEqual(voices.map((v) => v.at(-1)!.at)); // neither cut short nor left running
    expect(loudest).toBeLessThan(1);
  });
  const loaded = () => new Promise((resolve) => setTimeout(resolve, 5));
  it("a bump and a fall each play their own recording of a cat, at once and through the mute", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    await loaded();
    context().currentTime = 5;
    for (const sound of ["leap", "land", "stumble", "fall"] as const) sounds.play(sound);
    const { clips, gains } = context();
    expect(clips.map(({ buffer }) => (buffer as { clip: string }).clip)).toEqual([
      expect.stringContaining("bump"), expect.stringContaining("fall"),
    ]);
    for (const { to, at } of clips) {
      const level = gains.find((g) => g === to)!;
      expect(at).toBe(5);
      expect(volume(level)).toBeGreaterThan(0.3);
      expect(volume(level)).toBeLessThan(0.7);
    }
  });
  it("a cry can be cut short, without a click and without stopping the next one", async () => {
    const sounds = new Sounds(page);
    sounds.hush(); // nothing to stop yet
    await act("keydown");
    await loaded();
    context().currentTime = 5;
    sounds.play("fall");
    const level = context().gains.find((g) => g === context().clips[0]!.to)!.gain;
    context().currentTime = 5.2;
    sounds.hush();
    expect(level.changes.at(-1)!.value).toBe(0);
    expect(level.changes.at(-1)!.at).toBeCloseTo(5.21);
    expect(context().stops.at(-1)).toBeCloseTo(5.21);
    const stops = context().stops.length;
    sounds.hush();
    expect(context().stops).toHaveLength(stops);
    sounds.play("stumble");
    expect(context().clips).toHaveLength(2);
  });
  it("the recordings are fetched once, only after the player did something", async () => {
    const fetched = vi.fn(async (address: string) => new Response(address));
    vi.stubGlobal("fetch", fetched);
    new Sounds(page);
    expect(fetched).not.toHaveBeenCalled();
    await act("pointerdown");
    await act("pointerup");
    expect(fetched).toHaveBeenCalledTimes(2);
  });
  it.each([
    ["the network fails", async () => { throw new TypeError("offline"); }],
    ["the file is missing", async () => new Response("bump, not found", { status: 404 })],
  ])("when %s, the bump is still heard", async (_, answer) => {
    vi.stubGlobal("fetch", answer);
    const sounds = new Sounds(page);
    await act("keydown");
    await loaded();
    sounds.play("stumble");
    expect([context().clips.length, context().started > 0]).toEqual([0, true]);
  });
  it("muting fades within a moment instead of cutting off with a click", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    context().currentTime = 5;
    sounds.toggleMute();
    const faded = context().gains.flatMap((g) => g.gain.changes.slice(-1)).filter(({ value }) => value === 0);
    expect(faded).toHaveLength(2); // effects and music
    for (const { at } of faded) {
      expect(at).toBeGreaterThan(5.003);
      expect(at).toBeLessThan(5.05);
    }
  });
  it("mute silences what is already ringing, and is remembered", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    expect(volume()).toBeGreaterThan(0);
    sounds.toggleMute();
    expect([sounds.muted, volume()]).toEqual([true, 0]);
    sounds.play("finish"); // must not be heard halfway when the sound comes back
    expect(context().started).toBe(0);

    FakeContext.made = [];
    page = new EventTarget();
    const later = new Sounds(page);
    expect(later.muted).toBe(true);
    await act("keydown");
    expect(volume()).toBe(0);
    later.toggleMute();
    expect([later.muted, volume() > 0, new Sounds(page).muted]).toEqual([false, true, false]);
  });
  it.each([["chase", 0.2, 0.75], ["calm", 0.05, 0.12]] as const)("the %s is audible, leaves room for the effects and is on time", async (tune, least, most) => {
    const sounds = new Sounds(page);
    await act("keydown");
    const steps = new Map<number, number>();
    for (let now = 0; now < 40; now += 0.016) { // more than the whole song
      context().currentTime = now;
      const before = context().gains.length;
      sounds.keepMusicUp(tune);
      for (const { gain, to } of context().gains.slice(before)) {
        const [start, top] = gain.changes;
        expect(start!.at).toBeGreaterThanOrEqual(now);
        steps.set(start!.at, (steps.get(start!.at) ?? 0) + top!.value * volume(to));
      }
    }
    // A filter of its own for every note is too much work for a phone.
    expect(context().filters.length).toBeLessThan(200);
    expect(steps.size).toBeGreaterThan(80); // steps, not everything at the start of a frame
    const loudest = Math.max(...steps.values());
    expect(loudest).toBeGreaterThan(least);
    expect(loudest).toBeLessThan(most); // if every wave peaked together, which they do not
    const beats = [...steps.keys()].slice(1).map((at, i) => at - [...steps.keys()][i]!);
    for (const beat of beats) expect(beat).toBeCloseTo(beats[0]!, 6);
  });
  it("changing the tune fades the old one out, and it goes on from there when it comes back", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    const notes = (tune: "chase" | "calm", at: number) => {
      context().currentTime = at;
      const before = context().gains.length;
      sounds.keepMusicUp(tune);
      return context().gains.slice(before);
    };
    const chase = notes("chase", 0)[0]!;
    expect(volume(chase.to)).toBeGreaterThan(0.1);
    const calm = notes("calm", 1)[0]!;
    expect([volume(chase.to), volume(calm.to) > 0.05]).toEqual([0, true]);
    notes("chase", 2);
    expect([volume(chase.to) > 0.1, volume(calm.to)]).toEqual([true, 0]);
  });
  it.each([["effects", "music"], ["music", "effects"]] as const)("the %s can be turned off alone, and it is remembered", async (off, on) => {
    const sounds = new Sounds(page);
    await act("keydown");
    const heard = { effects: () => played(() => sounds.play("leap")), music: () => played(() => { context().currentTime += 1; sounds.keepMusicUp("chase"); }) };
    const level = heard[off]()[0];
    expect(level).toBeGreaterThan(0);
    sounds.toggle(off);
    expect([sounds[off], sounds[on], sounds.muted]).toEqual([false, true, false]);
    expect(heard[off]()).toEqual([]);
    for (const loud of heard[on]()) expect(loud).toBeGreaterThan(0.1);
    const later = new Sounds(new EventTarget());
    expect([later[off], later[on]]).toEqual([false, true]);
    sounds.toggle(off);
    expect(heard[off]()[0]).toBeCloseTo(level!);
  });
  it("turning the effects off stops a cry that is already ringing", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    await loaded();
    sounds.play("fall");
    sounds.toggle("effects");
    expect(volume(context().clips[0]!.to)).toBe(0);
  });
  it("unmuting brings back only what was on before", async () => {
    const sounds = new Sounds(page);
    const now = () => [sounds.effects, sounds.music, sounds.muted];
    sounds.toggle("music");
    sounds.toggleMute();
    expect(now()).toEqual([false, false, true]);
    sounds.toggleMute();
    expect(now()).toEqual([true, false, false]);
    // Both turned off one by one: unmuting must do something.
    sounds.toggle("effects");
    expect(now()).toEqual([false, false, true]);
    sounds.toggleMute();
    expect(sounds.muted).toBe(false);
  });
  it.each([["effects", "music"], ["music", "effects"]] as const)("unmuting after a reload keeps the %s off that were off before", (off, on) => {
    const sounds = new Sounds(page);
    sounds.toggle(off);
    sounds.toggleMute();
    const later = new Sounds(new EventTarget());
    expect(later.muted).toBe(true);
    later.toggleMute();
    expect([later[off], later[on]]).toEqual([false, true]);
  });
  it("the tunes give way to each other gently, but quickly", async () => {
    const sounds = new Sounds(page);
    await act("keydown");
    const blends: number[] = [];
    for (const { gain } of context().gains) {
      const change = gain.setTargetAtTime;
      gain.setTargetAtTime = ((value: number, at: number, blend: number) => { blends.push(blend); change(value, at); }) as typeof change;
    }
    sounds.keepMusicUp("chase");
    sounds.keepMusicUp("calm");
    sounds.stopMusic();
    expect(blends.length).toBeGreaterThan(4);
    for (const blend of blends) {
      expect(blend).toBeGreaterThan(0.03);
      expect(blend).toBeLessThan(0.3);
    }
  });
  it("stopping the music silences notes that still ring, until it is asked for again", async () => {
    const sounds = new Sounds(page);
    sounds.stopMusic(); // nothing to stop yet
    await act("keydown");
    const before = context().gains.length;
    sounds.keepMusicUp("calm");
    const { to } = context().gains[before]!;
    sounds.stopMusic();
    expect(volume(to)).toBe(0);
    sounds.keepMusicUp("calm");
    expect(volume(to)).toBeGreaterThan(0.05);
  });
  it("whoever muted the game before there were two switches still has silence", () => {
    stored.set("catour.muted", "1");
    const sounds = new Sounds(page);
    expect(sounds.muted).toBe(true);
    sounds.toggle("effects");
    const later = new Sounds(page);
    expect([later.effects, later.music]).toEqual([true, false]);
  });
  it("music starts with the first tap, and is silent while muted", async () => {
    const sounds = new Sounds(page);
    sounds.keepMusicUp("chase");
    expect(FakeContext.made).toHaveLength(0);
    await act("keydown");
    sounds.keepMusicUp("chase");
    const started = context().started;
    expect(started).toBeGreaterThan(0);
    sounds.toggleMute();
    context().currentTime = 1;
    sounds.keepMusicUp("chase");
    expect(context().started).toBe(started);
    sounds.toggleMute();
    sounds.keepMusicUp("chase");
    expect(context().started).toBeGreaterThan(started);
  });
  it("is heard on a silenced iPhone, but leaves other apps alone while the game is muted", async () => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession });
    const sounds = new Sounds(page);
    expect(audioSession.type).toBe("auto"); // looking at the page must not stop someone's music
    await act("keydown");
    expect(audioSession.type).toBe("playback");
    sounds.toggle("music");
    expect(audioSession.type).toBe("playback");
    sounds.toggleMute();
    expect(audioSession.type).toBe("ambient");
    sounds.toggleMute();
    expect(audioSession.type).toBe("playback");
  });
  it("works without storage", async () => {
    const refuse = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
    const sounds = new Sounds(page);
    sounds.toggleMute();
    expect(sounds.muted).toBe(true);
  });
  it("a browser without audio, or out of audio, plays the game in silence", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const sounds = new Sounds(page);
    await act("keydown");
    sounds.play("leap");
    vi.stubGlobal("AudioContext", class { constructor() { throw new Error("too many"); } });
    await act("keydown");
    sounds.play("leap");
    sounds.toggleMute();
    expect(sounds.muted).toBe(true);
  });
});

it("a held note keeps its strength until just before its end; others fade from the start", async () => {
  const shape = (hold: boolean) => {
    const context = new FakeContext();
    playVoices(context as unknown as AudioContext, {} as AudioNode, [{ wave: "sawtooth", from: 440, to: 440, length: 1, loud: 0.2, hold }], 3);
    return context.gains[0]!.gain.changes;
  };
  expect(shape(true).filter((c) => c.value === 0.2 && c.at > 3.8 && c.at < 3.97)).toHaveLength(1);
  expect(shape(false).filter((c) => c.value === 0.2 && c.at > 3.1)).toHaveLength(0);
  for (const changes of [shape(true), shape(false)]) expect(changes.at(-1)).toEqual({ value: 0.0001, at: 4 });
});

it("a dull tone goes through a filter, a plain one does not", () => {
  const cutoffs = (dull?: number) => {
    const context = new FakeContext();
    playVoices(context as unknown as AudioContext, {} as AudioNode, [{ wave: "sawtooth", from: 440, to: 440, length: 1, loud: 0.2, dull }], 0);
    return context.filters.map((f) => [f.type, f.frequency.value]);
  };
  expect([cutoffs(900), cutoffs()]).toEqual([[["lowpass", 900]], []]);
});

it("notes share a filter only when it is the same one", () => {
  const context = new FakeContext();
  const output = {} as AudioNode;
  const tone = (dull: number) => ({ wave: "sawtooth" as const, from: 440, to: 440, length: 1, loud: 0.2, dull });
  const hiss = { wave: "hiss" as const, from: 900, to: 900, length: 1, loud: 0.2 };
  playVoices(context as unknown as AudioContext, output, [tone(900), tone(1800), tone(900), hiss], 0);
  expect(context.filters.map((f) => [f.type, f.frequency.value])).toEqual([["lowpass", 900], ["lowpass", 1800], ["highpass", 900]]);
});
