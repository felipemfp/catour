import type { Voice } from "./synth";

// Three in the morning, on tiptoe: a walking bass, brushes, soft chords and a sparse tune.
// A minor, so that the notes of a catch and of the finish fit over it.
const BEAT = 60 / 126;
const STEPS_PER_BAR = 8;
/** How far ahead notes are handed to the browser, in seconds. Longer than the slowest frame. */
const AHEAD = 0.25;

const SEMITONES: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

/** In hertz, for a note such as "G#2". */
export function pitch(note: string): number {
  const semitone = SEMITONES[note.slice(0, -1)];
  if (semitone === undefined) throw new Error(`no such note: ${note}`);
  return 440 * 2 ** ((semitone - 9) / 12 + Number(note.at(-1)) - 4);
}

/** Eight steps to a bar. A dot is a rest; notes joined by a plus sound together. */
const part = (bars: string[]): number[][] =>
  bars.flatMap((bar) => bar.split(" ").map((step) => (step === "." ? [] : step.split("+").map(pitch))));

const REST = ". . . . . . . .";
const walk = (...notes: string[]) => notes.map((note) => `${note} .`).join(" ");
/** Chords fall on the first beat and just before the third, or answer late in the bar. */
const comp = (chord: string) => `${chord} . . ${chord} . . . .`;
const late = (chord: string) => `. . . . . ${chord} . .`;

const AM = "C4+E4+G4", DM = "C4+F4+A4", F7 = "C4+D#4+A4", E7 = "B3+D4+G#4", BM = "B3+D4+F4+A4";

export const SONG = {
  bass: part([
    walk("A2", "C3", "E3", "G3"), walk("A3", "G3", "E3", "C3"), walk("D3", "F3", "A3", "F3"), walk("A2", "C3", "E3", "D#3"),
    walk("F2", "A2", "C3", "D#3"), walk("E2", "G#2", "B2", "D3"), walk("A2", "E3", "C3", "B2"), walk("E2", "F#2", "G#2", "B2"),
    walk("D3", "A2", "D3", "F3"), walk("A3", "F3", "D3", "C3"), walk("A2", "B2", "C3", "E3"), walk("A3", "E3", "C3", "A2"),
    walk("B2", "D3", "F3", "A3"), walk("E3", "D3", "B2", "G#2"), walk("A2", "C3", "E3", "C3"), walk("E3", "D3", "B2", "G#2"),
  ]),
  chords: part([
    comp(AM), late(AM), comp(DM), late(AM), comp(F7), late(E7), comp(AM), late(E7),
    comp(DM), late(DM), comp(AM), late(AM), comp(BM), late(E7), comp(AM), late(E7),
  ]),
  tune: part([
    ". . A4 C5 . E5 . D#5", "E5 . . . . . . .", ". . D5 F5 . A5 . G#5", "A5 . . E5 . . . .",
    ". . D#5 C5 . A4 . C5", "B4 . . G#4 . . . .", "A4 . . . . C5 B4 .", "G#4 . . . . . . .",
    "F5 . D5 . . . A4 .", REST, "E5 . C5 . . . A4 .", REST,
    "D5 . . F5 . . D5 .", "E5 . D5 . B4 . G#4 .", "A4 . . . . . . .", REST,
  ]),
};
const STEPS = SONG.bass.length;

/** Everything that sounds at one step of the song. */
export function voicesAt(step: number): Voice[] {
  const voices: Voice[] = [];
  for (const hz of SONG.bass[step]!) {
    voices.push({ wave: "triangle", from: hz, to: hz, length: 0.8, loud: 0.42 });
    // An octave up, for speakers too small for the low note.
    voices.push({ wave: "sine", from: hz * 2, to: hz * 2, length: 0.45, loud: 0.12 });
  }
  for (const hz of SONG.chords[step]!) voices.push({ wave: "sine", from: hz, to: hz, length: 1.3, loud: 0.07 });
  for (const hz of SONG.tune[step]!) {
    voices.push({ wave: "sine", from: hz, to: hz, length: 1.3, loud: 0.16 });
    // The short ring of a mallet on metal.
    voices.push({ wave: "sine", from: hz * 4, to: hz * 4, length: 0.09, loud: 0.05 });
  }
  const inBar = step % STEPS_PER_BAR;
  if (inBar % 4 === 2) voices.push({ wave: "hiss", from: 5000, to: 5000, length: 0.12, loud: 0.1 });
  else if (inBar % 4 === 3 || inBar % 4 === 0) voices.push({ wave: "hiss", from: 7000, to: 7000, length: 0.05, loud: 0.05 });
  return voices;
}

/** Hands out the steps of the song just before they sound. Stops by itself when nobody asks. */
export class Music {
  private step = 0;
  private next = 0;

  /** To be called every frame. `now` and `at` are on the audio clock, in seconds. */
  keepUp(now: number, start: (step: number, at: number) => void): void {
    // Just begun, or back from a pause: go on from here rather than catching up.
    if (this.next < now) this.next = now;
    while (this.next < now + AHEAD) {
      start(this.step, this.next);
      // Swing: the first half of a beat is twice as long as the second.
      this.next += (BEAT * (this.step % 2 ? 1 : 2)) / 3;
      this.step = (this.step + 1) % STEPS;
    }
  }
}
