import type { Sound } from "./sfx";

/** One tone or puff of noise that slides from one pitch to another and fades out. */
export interface Voice {
  wave: OscillatorType | "noise" | "hiss";
  /** In hertz. Noise keeps only what is below this pitch, hiss only what is above. */
  from: number;
  to: number;
  /** Seconds after the sound begins. */
  at?: number;
  length: number;
  loud: number;
  /** Stays loud until just before the end, like a blown or bowed note, instead of fading like a struck one. */
  hold?: boolean;
  /** For tones: softens everything above this pitch, in hertz. */
  dull?: number;
}

/** A hoarse voice that drops quickly, and a breath on top. */
const woof = (at: number, pitch: number): Voice[] => [
  { wave: "sawtooth", from: pitch, to: pitch * 0.45, at, length: 0.15, loud: 0.5, dull: 1400 },
  { wave: "square", from: pitch * 1.52, to: pitch * 0.6, at, length: 0.09, loud: 0.16, dull: 1400 },
  { wave: "noise", from: 2600, to: 500, at, length: 0.09, loud: 0.3 },
];

const VOICES: Record<Sound, Voice[]> = {
  // A light upward swish.
  leap: [
    { wave: "sine", from: 480, to: 1150, length: 0.15, loud: 0.34 },
    { wave: "noise", from: 1500, to: 5000, length: 0.12, loud: 0.2 },
  ],
  // Soft paws: a low thud, but not so low that a phone's speaker leaves it out.
  land: [
    { wave: "sine", from: 360, to: 130, length: 0.11, loud: 0.45 },
    { wave: "noise", from: 2200, to: 400, length: 0.08, loud: 0.45 },
  ],
  // Only the bump. The cat's cry is a recording, see sfx.ts.
  stumble: [{ wave: "noise", from: 1400, to: 150, length: 0.16, loud: 0.6 }],
  fall: [{ wave: "noise", from: 1000, to: 120, length: 0.2, loud: 0.7 }],
  // Two bright notes, high above everything else.
  catch: [
    { wave: "triangle", from: 1319, to: 1319, length: 0.12, loud: 0.3 },
    { wave: "triangle", from: 1976, to: 1976, at: 0.07, length: 0.3, loud: 0.3 },
  ],
  // Four rising notes.
  finish: [
    { wave: "triangle", from: 523, to: 523, length: 0.2, loud: 0.3 },
    { wave: "triangle", from: 659, to: 659, at: 0.11, length: 0.2, loud: 0.3 },
    { wave: "triangle", from: 784, to: 784, at: 0.22, length: 0.2, loud: 0.3 },
    { wave: "triangle", from: 1047, to: 1047, at: 0.33, length: 0.6, loud: 0.35 },
  ],
  bark: woof(0, 430),
  // The cat is up on the wall, and the dog tells it what it thinks of that.
  caught: [...woof(0, 430), ...woof(0.28, 470), ...woof(0.95, 430), ...woof(1.2, 480)],
};

/** A start or stop faster than this is heard as a click. */
const ATTACK = 0.005;
const SILENT = 0.0001;
/** How long a held note takes to end, in seconds. */
const RELEASE = 0.06;

const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Half a second of noise, longer than any puff above. */
function noise(context: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(context);
  if (!buffer) {
    buffer = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noises.set(context, buffer);
  }
  return buffer;
}

const filters = new WeakMap<AudioNode, Map<string, BiquadFilterNode>>();
/** All notes with the same fixed filter go through one: making one for every note is slow on phones. */
function sharedFilter(context: BaseAudioContext, output: AudioNode, type: "lowpass" | "highpass", cutoff: number): AudioNode {
  let known = filters.get(output);
  if (!known) filters.set(output, (known = new Map()));
  const key = `${type} ${cutoff}`;
  let filter = known.get(key);
  if (!filter) {
    filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    filter.connect(output);
    known.set(key, filter);
  }
  return filter;
}

export function synthesize(context: BaseAudioContext, output: AudioNode, sound: Sound): void {
  playVoices(context, output, VOICES[sound], context.currentTime);
}

export function playVoices(context: BaseAudioContext, output: AudioNode, voices: Voice[], when: number): void {
  for (const { wave, from, to, at = 0, length, loud, hold, dull } of voices) {
    const start = when + at;
    const end = start + length;
    const slide = (pitch: AudioParam) => {
      // A slide is worked out anew for every sample, which is too much for a phone when nothing changes.
      if (from === to) return void (pitch.value = from);
      pitch.setValueAtTime(from, start);
      pitch.exponentialRampToValueAtTime(to, end);
    };

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(loud, start + ATTACK);
    if (hold) envelope.gain.setValueAtTime(loud, end - RELEASE);
    envelope.gain.exponentialRampToValueAtTime(SILENT, end);

    let source: AudioScheduledSourceNode;
    if (wave === "noise" || wave === "hiss") {
      const puff = context.createBufferSource();
      puff.buffer = noise(context);
      const type = wave === "noise" ? "lowpass" : "highpass";
      if (from === to) envelope.connect(sharedFilter(context, output, type, from));
      else {
        const filter = context.createBiquadFilter();
        filter.type = type;
        slide(filter.frequency);
        envelope.connect(filter).connect(output);
      }
      source = puff;
    } else {
      const tone = context.createOscillator();
      tone.type = wave;
      slide(tone.frequency);
      envelope.connect(dull ? sharedFilter(context, output, "lowpass", dull) : output);
      source = tone;
    }
    source.connect(envelope);
    source.start(start);
    source.stop(end);
  }
}
