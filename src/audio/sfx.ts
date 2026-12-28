import type { SimState } from "../game/types";
import { recall, remember } from "../storage";
import bump from "./cat/bump.mp3?url";
import fall from "./cat/fall.mp3?url";
import { Music, SONG } from "./music";
import { playVoices, synthesize } from "./synth";

/** A stumble is running into something; a fall is a missed jump. */
export type Sound = "leap" | "land" | "stumble" | "fall" | "catch" | "finish";

/** Recordings of real cats. Where they come from is in cat/README.md. */
const CRIES: Partial<Record<Sound, string>> = { stumble: bump, fall };
/** Loud enough to stand out from the music. */
const CRY_VOLUME = 0.8;

/** The sounds of one step of the run. */
export function soundsFor(before: SimState, after: SimState): Sound[] {
  const sounds: Sound[] = [];
  const entered = after.phase !== before.phase;
  // In the air only a leap turns the cat upwards, also one just past an edge.
  if (after.phase === "air" && after.vy > 0 && before.vy <= 0) sounds.push("leap");
  if (before.phase === "air" && after.phase === "run") sounds.push("land");
  if (entered && after.phase === "stumble") sounds.push(before.phase === "twist" ? "fall" : "stumble");
  if (after.dot.catches > before.dot.catches) sounds.push("catch");
  if (entered && after.phase === "finished") sounds.push("finish");
  return sounds;
}

const MUTED = "catour.muted";
const VOLUME = 0.6;
/** Quiet enough for the sounds of the run to stand out. */
const MUSIC_VOLUME = 0.5;
/** Seconds. Muting faster than this is heard as a click. */
const FADE = 0.01;
/** Browsers allow sound only from one of these; which one depends on the browser and on touch or mouse. */
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"];

export class Sounds {
  muted = recall(MUTED) === "1";
  private audio: { context: AudioContext; volume: GainNode; music: GainNode } | null = null;
  private music = new Music();
  private cries = new Map<Sound, AudioBuffer>();
  private crying: { source: AudioBufferSourceNode; level: GainNode } | null = null;

  constructor(page: EventTarget = window) {
    // Kept for good: a phone call or a locked screen can stop the sound at any time.
    for (const gesture of GESTURES) page.addEventListener(gesture, () => this.wake(), { capture: true, passive: true });
  }

  /** Does nothing while the browser keeps the sound off: saved-up sounds would all burst out later. */
  play(sound: Sound): void {
    if (this.muted || this.audio?.context.state !== "running") return;
    const { context, volume } = this.audio;
    synthesize(context, volume, sound);
    const cry = this.cries.get(sound);
    if (!cry) return;
    const level = context.createGain();
    level.gain.value = CRY_VOLUME;
    level.connect(volume);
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

  /** Plays the next bit of the music. To be called every frame; it stops soon after the calls do. */
  keepMusicUp(): void {
    if (this.muted || this.audio?.context.state !== "running") return;
    const { context, music } = this.audio;
    this.music.keepUp(context.currentTime, (step, at) => playVoices(context, music, SONG[step]!, at));
  }

  toggleMute(): void {
    this.muted = !this.muted;
    remember(MUTED, this.muted ? "1" : "0");
    if (!this.audio) return;
    const { context, volume } = this.audio;
    volume.gain.setValueAtTime(this.muted ? VOLUME : 0, context.currentTime);
    volume.gain.linearRampToValueAtTime(this.muted ? 0 : VOLUME, context.currentTime + FADE);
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
    const context = new AudioContext();
    const volume = context.createGain();
    volume.gain.value = this.muted ? 0 : VOLUME;
    volume.connect(context.destination);
    const music = context.createGain();
    music.gain.value = MUSIC_VOLUME;
    music.connect(volume);
    for (const [sound, address] of Object.entries(CRIES)) void this.load(context, sound as Sound, address);
    return { context, volume, music };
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
