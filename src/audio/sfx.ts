import type { SimState } from "../game/types";
import { recall, remember } from "../storage";
import { synthesize } from "./synth";

export type Sound = "leap" | "land" | "stumble" | "catch" | "finish";

/** The sounds of one step of the run. */
export function soundsFor(before: SimState, after: SimState): Sound[] {
  const sounds: Sound[] = [];
  const entered = after.phase !== before.phase;
  // In the air only a leap turns the cat upwards, also one just past an edge.
  if (after.phase === "air" && after.vy > 0 && before.vy <= 0) sounds.push("leap");
  if (before.phase === "air" && after.phase === "run") sounds.push("land");
  if (entered && after.phase === "stumble") sounds.push("stumble");
  if (after.dot.catches > before.dot.catches) sounds.push("catch");
  if (entered && after.phase === "finished") sounds.push("finish");
  return sounds;
}

const MUTED = "catour.muted";
const VOLUME = 0.7;
/** Browsers allow sound only from one of these; which one depends on the browser and on touch or mouse. */
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"];

export class Sounds {
  muted = recall(MUTED) === "1";
  private audio: { context: AudioContext; volume: GainNode } | null = null;

  constructor(page: EventTarget = window) {
    // Kept for good: a phone call or a locked screen can stop the sound at any time.
    for (const gesture of GESTURES) page.addEventListener(gesture, () => this.wake(), { capture: true, passive: true });
  }

  /** Does nothing while the browser keeps the sound off: saved-up sounds would all burst out later. */
  play(sound: Sound): void {
    if (this.muted || this.audio?.context.state !== "running") return;
    synthesize(this.audio.context, this.audio.volume, sound);
  }

  toggleMute(): void {
    this.muted = !this.muted;
    remember(MUTED, this.muted ? "1" : "0");
    this.setVolume();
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
    volume.connect(context.destination);
    this.audio = { context, volume };
    this.setVolume();
    return this.audio;
  }

  private setVolume(): void {
    if (this.audio) this.audio.volume.gain.value = this.muted ? 0 : VOLUME;
  }
}
