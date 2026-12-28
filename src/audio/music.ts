import type { Voice } from "./synth";

// A movie chase: racing strings over a pounding pulse, brass that calls out in the middle, and a
// bass that climbs at the end until it falls back into the beginning.
// A minor, so that the notes of a catch and of the finish fit over it.
const STEPS_PER_BAR = 16;
/** Seconds: a sixteenth note at 160 beats per minute. */
const STEP = 60 / 160 / 4;
/** How far ahead notes are handed to the browser, in seconds. Longer than the slowest frame. */
const AHEAD = 0.25;

const SEMITONES: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

/** In hertz, for a note such as "G#2". */
export function pitch(note: string): number {
  const semitone = SEMITONES[note.slice(0, -1)];
  if (semitone === undefined) throw new Error(`no such note: ${note}`);
  return 440 * 2 ** ((semitone - 9) / 12 + Number(note.at(-1)) - 4);
}

interface Chord {
  bass: string;
  /** What the strings race on, and the notes they jump up to. */
  low: string;
  high: [string, string, string];
}
const CHORDS = {
  Am: { bass: "A2", low: "A3", high: ["E4", "A4", "C5"] },
  F: { bass: "F2", low: "A3", high: ["F4", "A4", "C5"] },
  C: { bass: "C3", low: "G3", high: ["E4", "G4", "C5"] },
  G: { bass: "G2", low: "B3", high: ["D4", "G4", "B4"] },
  Dm: { bass: "D3", low: "A3", high: ["F4", "A4", "D5"] },
  Bb: { bass: "A#2", low: "A#3", high: ["D4", "F4", "A#4"] },
  E: { bass: "E2", low: "G#3", high: ["E4", "G#4", "B4"] },
  // The same A underneath while the chord on top rubs against it.
  BbOverA: { bass: "A2", low: "A#3", high: ["D4", "F4", "A#4"] },
  // Steps between the chords of the climb.
  FSharp: { bass: "F#2", low: "A3", high: ["F#4", "A4", "C5"] },
  GSharp: { bass: "G#2", low: "G#3", high: ["D4", "F4", "B4"] },
} satisfies Record<string, Chord>;

/** Sixteen steps, `x` where something sounds. */
const LUNGE = "x..x..x..x..x.x."; // three, three, three, three, two, two
const PULSE = "x.x.x.x.x.x.x.xx";
const HEARTBEAT = "x.......x.......";
const KICK = "x.....x.x..x....";
const SNARE = "....x.......x...";
const EIGHTHS = "x.x.x.x.x.x.x.x.";

interface Bar {
  chord: keyof typeof CHORDS;
  section: "hunt" | "chase" | "climb";
  /** The brass tune: note, step it starts on, steps it lasts. */
  tune?: [note: string, step: number, steps: number][];
}
const hunt = (...chords: Bar["chord"][]): Bar[] => chords.map((chord) => ({ chord, section: "hunt" }));
const climb = (...chords: Bar["chord"][]): Bar[] => chords.map((chord) => ({ chord, section: "climb" }));
const chase = (chord: Bar["chord"], ...tune: NonNullable<Bar["tune"]>): Bar => ({ chord, section: "chase", tune });

const BARS: Bar[] = [
  ...hunt("Am", "Am", "F", "G", "Am", "Am", "Dm", "E"),
  chase("Am", ["E4", 0, 6], ["A4", 6, 6], ["B4", 12, 4]),
  chase("F", ["C5", 0, 10], ["B4", 10, 2], ["A4", 12, 4]),
  chase("C", ["G4", 0, 6], ["C5", 6, 6], ["D5", 12, 4]),
  chase("G", ["D5", 0, 12], ["B4", 12, 4]),
  chase("Dm", ["F5", 0, 6], ["E5", 6, 6], ["D5", 12, 4]),
  chase("Am", ["E5", 0, 10], ["C5", 10, 2], ["A4", 12, 4]),
  chase("Bb", ["A#4", 0, 6], ["D5", 6, 6], ["F5", 12, 4]),
  chase("E", ["E5", 0, 8], ["G#4", 8, 4], ["B4", 12, 4]),
  ...climb("Am", "BbOverA", "Am", "BbOverA", "F", "FSharp", "G", "GSharp"),
];

function voicesFor(bar: Bar, index: number, step: number): Voice[] {
  const voices: Voice[] = [];
  const on = (pattern: string) => pattern[step] === "x";
  const { bass, low, high }: Chord = CHORDS[bar.chord];
  const { section } = bar;
  const last = index === BARS.length - 1;

  if (on(PULSE)) {
    const hz = pitch(bass);
    voices.push({ wave: "sawtooth", from: hz, to: hz, length: 0.17, loud: 0.3, dull: 900 });
  }
  // Strings: short strokes, the jumps louder than the notes between them.
  const jump = LUNGE.slice(0, step).split("x").length - 1;
  const stroke = pitch(on(LUNGE) ? high[[0, 1, 2, 1, 2, 1][jump]!]! : low);
  voices.push({ wave: "sawtooth", from: stroke, to: stroke, length: 0.14, loud: on(LUNGE) ? 0.27 : 0.13, dull: 2800 });

  for (const [note, from, steps] of bar.tune ?? []) {
    if (from !== step) continue;
    const hz = pitch(note);
    voices.push({ wave: "sawtooth", from: hz, to: hz, length: steps * STEP, loud: 0.1, hold: true, dull: 1800 });
    voices.push({ wave: "sawtooth", from: hz / 2, to: hz / 2, length: steps * STEP, loud: 0.07, hold: true, dull: 1200 });
  }
  if (section === "climb" && on(LUNGE)) {
    // Brass stabs and big drums on every lunge, louder from bar to bar.
    const loud = 0.12 + 0.012 * (index - BARS.findIndex((b) => b.section === "climb"));
    for (const note of high) voices.push({ wave: "sawtooth", from: pitch(note), to: pitch(note), length: 0.2, loud, dull: 2600 });
    voices.push({ wave: "sine", from: 210, to: 90, length: 0.2, loud: 0.3 });
  }
  if (on(section === "hunt" ? HEARTBEAT : KICK)) {
    voices.push({ wave: "sine", from: 170, to: 48, length: 0.18, loud: 0.45 });
    voices.push({ wave: "noise", from: 2500, to: 300, length: 0.03, loud: 0.15 });
  }
  if (!last && on(SNARE) && (section !== "hunt" || index >= 4)) voices.push(...snare(0.2));
  // The roll into the next round, louder with every stroke.
  if (last) voices.push(...snare(0.1 + 0.012 * step));
  if (on(EIGHTHS)) voices.push({ wave: "hiss", from: 7000, to: 7000, length: 0.04, loud: step % 4 ? 0.07 : 0.04 });
  if (step === 0 && (index === 0 || section !== BARS[index - 1]!.section)) {
    voices.push({ wave: "hiss", from: 5000, to: 5000, length: 0.5, loud: 0.16 });
  }
  return voices;
}

const snare = (loud: number): Voice[] => [
  { wave: "hiss", from: 1800, to: 1800, length: 0.13, loud },
  { wave: "triangle", from: 230, to: 150, length: 0.08, loud: loud * 0.8 },
];

const CHASE: Voice[][] = BARS.flatMap((bar, index) =>
  Array.from({ length: STEPS_PER_BAR }, (_, step) => voicesFor(bar, index, step)),
);

/** Eighth notes, at 80 beats per minute. */
const CALM_STEP = 60 / 80 / 2;
/** The middle of the chase as a lullaby: its tune at a quarter of the speed over plucked chords. */
const CALM: Voice[][] = BARS.filter((bar) => bar.tune).flatMap(({ chord, tune }) => {
  const { bass, low, high }: Chord = CHORDS[chord];
  const [a, b, c] = high;
  return [low, a, b, c, b, a, b, a].map((plucked, step) => {
    const voices: Voice[] = [{ wave: "triangle", from: pitch(plucked), to: pitch(plucked), length: 0.9, loud: step ? 0.13 : 0.18, dull: 1600 }];
    if (step === 0) voices.push({ wave: "triangle", from: pitch(bass), to: pitch(bass), length: 7 * CALM_STEP, loud: 0.2, dull: 900 });
    for (const [note, from, steps] of tune!) {
      if (from === step * 2) voices.push({ wave: "sine", from: pitch(note), to: pitch(note), length: (steps / 2) * CALM_STEP, loud: 0.11, hold: true });
    }
    return voices;
  });
});

export interface Tune {
  /** Everything that sounds at each step. */
  song: Voice[][];
  /** Seconds. */
  step: number;
}
export const TUNES = {
  chase: { song: CHASE, step: STEP },
  calm: { song: CALM, step: CALM_STEP },
} satisfies Record<string, Tune>;

/** Hands out the steps of the song just before they sound. Stops by itself when nobody asks. */
export class Music {
  private step = 0;
  private next = 0;

  constructor(private tune: Tune) {}

  /** To be called every frame. `now` and `at` are on the audio clock, in seconds. */
  keepUp(now: number, start: (step: number, at: number) => void): void {
    // Just begun, or back from a pause: go on from here rather than catching up.
    if (this.next < now) this.next = now;
    while (this.next < now + AHEAD) {
      start(this.step, this.next);
      this.next += this.tune.step;
      this.step = (this.step + 1) % this.tune.song.length;
    }
  }
}
