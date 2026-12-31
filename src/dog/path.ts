import type { Solid } from "../game/types";
import { crawling, LEAP, mix, NOSE, running, SIZE, type DogPose } from "./poses";

/** What the dog does at a place. `y` is the height of what is under its middle. */
export interface Passing { y: number; pose: DogPose; aloft: boolean }

/** The hips and the chest are this far from the middle of the dog, in metres. */
const REACH = 0.122 * SIZE;
/** Nothing shorter than this is worth landing on. */
const LANDS_ON = 2.5;
/** How far before and behind a short thing the dog is off the ground, and how far above it its feet are. */
const HOP = 1.25;
const CLEARS = 0.1;
/** Steeper than this it does not tilt. */
const STEEPEST = 0.75;
/** Its legs are drawn up within so many metres of a leap. */
const TUCKS = 0.3;
/** and it turns into the leap within so many. */
const TURNS = 0.7;
/** From here to there, seen from its middle, it is flat when something hangs above it, and so far it takes to get down. */
const [NOSE_ROOM, RUMP_ROOM, DUCKS] = [NOSE + 0.1, 0.72, 0.75];

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** The way of the feet over one thing: how high they are at `x`, and how far from the ends of a leap. */
function over(o: Solid, x: number): { y: number; aloft: number } {
  const [from, to, top] = [o.x, o.x + o.w, o.h];
  if (o.w < LANDS_ON) {
    const [half, middle] = [o.w / 2, (from + to) / 2];
    const peak = top / (1 - ((half + 0.1) / (half + HOP)) ** 2) + CLEARS;
    const part = (x - middle) / (half + HOP);
    return { y: Math.max(0, peak * (1 - part * part)), aloft: half + HOP - Math.abs(x - middle) };
  }
  // Up in an arc that comes down on the top, along it, and off its end.
  const peak = top + 0.1 + 0.13 * top;
  const highest = from + 0.15 + 0.2 * top;
  const wide = (highest - from + 0.3) / Math.sqrt(1 - top / peak);
  const lands = highest + wide * Math.sqrt(1 - top / peak);
  const drop = 0.65 + 0.65 * top;
  if (x < lands) return { y: Math.max(0, peak * (1 - ((x - highest) / wide) ** 2)), aloft: Math.min(x - highest + wide, lands - x) };
  if (x < to) return { y: top, aloft: 0 };
  return { y: Math.max(0, top * (1 - ((x - to) / drop) ** 2)), aloft: Math.min(x - to, to + drop - x) };
}

/**
 * How the dog gets past the things around it with its nose at `nose`: over what stands on the ground, along the top
 * of what is long, and flat on its belly below what hangs. It depends on nothing but the place.
 */
export function passing(nose: number, solids: readonly Solid[]): Passing {
  const middle = nose - NOSE;
  let [hind, front, air, flat] = [0, 0, 0, 0];
  for (const o of solids) {
    if (o.x > middle + 4 || o.x + o.w < middle - 4) continue;
    if (o.y > 0) {
      const outside = Math.max(o.x - NOSE_ROOM - middle, middle - o.x - o.w - RUMP_ROOM);
      flat = Math.max(flat, smooth(1 - outside / DUCKS));
      continue;
    }
    const [a, b] = [over(o, middle - REACH), over(o, middle + REACH)];
    hind = Math.max(hind, a.y);
    front = Math.max(front, b.y);
    air = Math.max(air, a.aloft, b.aloft);
  }
  const tilt = Math.min(STEEPEST, Math.max(-STEEPEST, Math.atan2(front - hind, REACH * 2))) * smooth(air / TURNS);
  const leaps = air > 0 ? { ...mix(running(nose), LEAP, smooth(air / TUCKS)), tilt } : running(nose);
  return { y: (hind + front) / 2, pose: flat > 0 ? mix(leaps, crawling(nose), flat) : leaps, aloft: air > 0 };
}

/** A leap goes on at least this fast, in metres per second, */
const LEAPS_ON = 6;
/** and what the dog has gained by it is lost again over this share of the way it runs. */
const GIVES_BACK = 0.3;
/** It gets no nearer to the cat than by this share of its distance, */
const NEARER = 0.6;
/** or by this one where it only keeps its place because the cat comes back. */
const STAYS = 0.95;
/** Slower than this it cannot leap, if there is no room to finish the leap either: it drops back to the ground, */
const STALLS = 2.5;
/** within so many seconds. */
const DROPS_S = 0.15;
/** When it leaps again it is on its usual way at the latest this far before the thing. */
const LEAPS_WITHIN = 0.7;

/**
 * Where the dog is drawn. By the rules it is as slow as the cat when the cat brakes or hits a wall, but in the air
 * nothing can stop. So it finishes its leap, and then lets the cat get away again to where the rules put it.
 */
export class Follower {
  private last: number | null = null;
  private lead = 0;
  /** How far the cat has come back towards it, while it kept its place. */
  private held = 0;
  /** From 0 to 1: how far it has given up the leap that it had begun. */
  private dropped = 0;

  /** `nose` is where the dog is by the rules, `gap` metres behind the cat. */
  follow(nose: number, gap: number, solids: readonly Solid[], seconds: number): Passing & { x: number } {
    // The first time nobody knows yet how fast it is.
    const way = this.last === null ? Infinity : nose - this.last;
    this.last = nose;
    const { aloft } = passing(nose + this.lead, solids);
    let stalls = false;
    if (way < 0) {
      this.lead -= way;
      this.held -= way;
    } else this.held = Math.max(0, this.held - way * GIVES_BACK);
    if (aloft && way < LEAPS_ON * seconds) {
      const wanted = this.lead + LEAPS_ON * seconds - Math.max(0, way);
      this.lead = Math.max(this.lead, Math.min(wanted, gap * NEARER));
      stalls = this.lead < wanted && way < STALLS * seconds;
    } else if (!aloft && way > 0) this.lead = Math.max(0, this.lead - way * GIVES_BACK);
    this.lead = Math.min(this.lead, gap * NEARER + this.held, gap * STAYS);
    const x = nose + this.lead;
    this.dropped = clamp(this.dropped + (stalls ? seconds : -seconds) / DROPS_S);
    return { x, ...this.drop(x, solids) };
  }

  private drop(x: number, solids: readonly Solid[]): Passing {
    const leap = passing(x, solids);
    if (!this.dropped) return leap;
    const next = Math.min(...solids.filter((o) => o.y === 0 && o.x > x).map((o) => o.x));
    const part = smooth(this.dropped) * smooth((next - x) / LEAPS_WITHIN);
    const ground = passing(x, solids.filter((o) => o.x < x || o.y > 0));
    return { y: leap.y + (ground.y - leap.y) * part, pose: mix(leap.pose, ground.pose, part), aloft: part < 1 ? leap.aloft : ground.aloft };
  }
}
