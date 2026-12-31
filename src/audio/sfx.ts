import type { SimState } from "../game/types";
import { recall, remember } from "../storage";
import bump from "./cat/bump.mp3?url";
import fall from "./cat/fall.mp3?url";
import { Music, TUNES } from "./music";
import { playVoices, synthesize } from "./synth";

/** A stumble is running into something; a fall is a missed jump. */
export type Sound = "leap" | "land" | "stumble" | "fall" | "catch" | "finish" | "bark";

/** Recordings of real cats. Where they come from is in cat/README.md. */
const CRIES: Partial<Record<Sound, string>> = { stumble: bump, fall };
/** Loud enough to stand out from the music. */
const CRY_VOLUME = 0.8;

/** The dog barks each time it gets closer than one of these, in metres. */
const BARKS = [5, 3, 1.5];

/** The sounds of one step of the run. */
export function soundsFor(before: SimState, after: SimState): Sound[] {
  const sounds: Sound[] = [];
  const entered = after.phase !== before.phase;
  // In the air only a leap turns the cat upwards, also one just past an edge.
  if (after.phase === "air" && after.vy > 0 && before.vy <= 0) sounds.push("leap");
  if (before.phase === "air" && (after.phase === "run" || after.phase === "ride")) sounds.push("land");
  if (entered && after.phase === "stumble") sounds.push(before.phase === "twist" ? "fall" : "stumble");
  if (after.dot.catches > before.dot.catches) sounds.push("catch");
  if (entered && after.phase === "finished") sounds.push(after.dog ? "leap" : "finish"); // from the dog, onto the wall
  else if (BARKS.some((at) => before.dog && after.dog && before.dog.gap >= at && after.dog.gap < at)) sounds.push("bark");
  return sounds;
}

/** The game makes two kinds of sound, each with its own switch. */
export type Kind = "effects" | "music";
const KINDS: Kind[] = ["effects", "music"];
/** Before there were two switches, one muted everything. */
const MUTED = "catour.muted";
const BEFORE = "catour.before-mute";
const isOn = (kind: Kind) => (recall(`catour.${kind}`) ?? (recall(MUTED) === "1" ? "off" : "on")) === "on";

const VOLUME = 0.6;
/** Quiet enough for the sounds of the run to stand out. */
const LEVELS: Record<Kind, number> = { effects: 1, music: 0.5 };
/** Seconds. Muting faster than this is heard as a click. */
const FADE = 0.01;
/** The menus are quieter than the run. */
const TUNE_LEVELS = { chase: 1, calm: 0.6 };
/** How quickly one tune gives way to the other, in seconds. */
const BLEND = 0.1;
/** Browsers allow sound only from one of these; which one depends on the browser and on touch or mouse. */
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"];

/** What was on before everything was muted. */
function lastOn(): Kind[] {
  const known = recall(BEFORE)?.split(",") ?? [];
  const kinds = KINDS.filter((kind) => known.includes(kind));
  return kinds.length ? kinds : KINDS;
}

export class Sounds {
  effects = isOn("effects");
  music = isOn("music");
  /** What unmuting brings back. */
  private before = lastOn();
  private audio: ReturnType<Sounds["open"]> | null = null;
  private players = { chase: new Music(TUNES.chase), calm: new Music(TUNES.calm) };
  private tune: keyof typeof TUNES | null = null;
  private cries = new Map<Sound, AudioBuffer>();
  private crying: { source: AudioBufferSourceNode; level: GainNode } | null = null;

  constructor(page: EventTarget = window) {
    // Kept for good: a phone call or a locked screen can stop the sound at any time.
    for (const gesture of GESTURES) page.addEventListener(gesture, () => this.wake(), { capture: true, passive: true });
  }

  get muted(): boolean {
    return !this.effects && !this.music;
  }

  /** Does nothing while the browser keeps the sound off: saved-up sounds would all burst out later. */
  play(sound: Sound): void {
    if (!this.effects || this.audio?.context.state !== "running") return;
    const { context, effects } = this.audio;
    synthesize(context, effects, sound);
    const cry = this.cries.get(sound);
    if (!cry) return;
    const level = context.createGain();
    level.gain.value = CRY_VOLUME;
    level.connect(effects);
    const source = context.createBufferSource();
    source.buffer = cry;
    source.connect(level);
    source.start(context.currentTime);
    this.crying = { source, level };
  }

  /** Cuts a cry short, for example when the run is paused. */
  hush(): void {
    if (!this.audio || !this.crying) return;
    const { source, level } = this.crying;
    const now = this.audio.context.currentTime;
    level.gain.setValueAtTime(CRY_VOLUME, now);
    level.gain.linearRampToValueAtTime(0, now + FADE);
    source.stop(now + FADE);
    this.crying = null;
  }

  /** Plays the next bit of a tune. To be called every frame; it stops soon after the calls do. */
  keepMusicUp(tune: keyof typeof TUNES): void {
    if (!this.music || this.audio?.context.state !== "running") return;
    const { context, tunes } = this.audio;
    this.blendTo(tune);
    this.players[tune].keepUp(context.currentTime, (step, at) => playVoices(context, tunes[tune], TUNES[tune].song[step]!, at));
  }

  /** Also ends the notes that still ring, which in the calm tune can be long. */
  stopMusic(): void {
    this.blendTo(null);
  }

  private blendTo(tune: keyof typeof TUNES | null): void {
    if (!this.audio || tune === this.tune) return;
    this.tune = tune;
    const { context, tunes } = this.audio;
    for (const name of ["chase", "calm"] as const) {
      tunes[name].gain.setTargetAtTime(name === tune ? TUNE_LEVELS[name] : 0, context.currentTime, BLEND);
    }
  }

  toggle(kind: Kind): void {
    this.set(kind, !this[kind]);
  }

  /** Everything off, or back to what was on. */
  toggleMute(): void {
    if (this.muted) return this.before.forEach((kind) => this.set(kind, true));
    this.before = KINDS.filter((kind) => this[kind]);
    remember(BEFORE, this.before.join());
    this.before.forEach((kind) => this.set(kind, false));
  }

  /**
   * iPhones silence a page together with the ringer, unless it says that it plays media. That also
   * pauses the music of other apps, so not while the game is muted. Not in TypeScript's types.
   */
  private claimSpeaker(): void {
    const { audioSession } = navigator as { audioSession?: { type: string } };
    if (audioSession) audioSession.type = this.muted ? "ambient" : "playback";
  }

  private set(kind: Kind, on: boolean): void {
    this[kind] = on;
    remember(`catour.${kind}`, on ? "on" : "off");
    if (!this.audio) return;
    this.claimSpeaker();
    const { gain } = this.audio[kind];
    const now = this.audio.context.currentTime;
    gain.setValueAtTime(on ? 0 : LEVELS[kind], now);
    gain.linearRampToValueAtTime(on ? LEVELS[kind] : 0, now + FADE);
  }

  private wake(): void {
    try {
      this.audio ??= this.open();
    } catch {
      return; // No audio in this browser: the game plays in silence.
    }
    const { context } = this.audio;
    // Refused: the next tap or key tries again.
    if (context.state !== "running") context.resume().catch(() => {});
  }

  private open() {
    this.claimSpeaker();
    const context = new AudioContext();
    const through = (output: AudioNode, level: number) => {
      const node = context.createGain();
      node.gain.value = level;
      node.connect(output);
      return node;
    };
    const volume = through(context.destination, VOLUME);
    const effects = through(volume, this.effects ? LEVELS.effects : 0);
    const music = through(volume, this.music ? LEVELS.music : 0);
    const tunes = { chase: through(music, 0), calm: through(music, 0) };
    for (const [sound, address] of Object.entries(CRIES)) void this.load(context, sound as Sound, address);
    return { context, effects, music, tunes };
  }

  private async load(context: AudioContext, sound: Sound, address: string): Promise<void> {
    try {
      const response = await fetch(address);
      if (response.ok) this.cries.set(sound, await context.decodeAudioData(await response.arrayBuffer()));
    } catch {
      // Without the recording, only the bump itself is heard.
    }
  }
}
