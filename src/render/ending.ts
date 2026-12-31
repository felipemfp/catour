import type { Point, Solid } from "../game/types";
import { passing } from "../dog/path";
import { barkAt, barking, barksBy, mix, NOSE, SKID, type DogPose } from "../dog/poses";
import type { View } from "./scenery";
import { WALL_TOP } from "./street";

/** How long the cat is in the air on its way to the top of the wall. */
const SPRING_S = 0.6;
/** How far above the wall, or above the place it starts from, its arc rises. */
const CLEARS = 0.25;
/** The picture comes to rest a little later than the cat. */
const CAMERA_S = 1.1;

/** The dog comes to a stop within this many metres, or it would have to be too fast. */
const FARTHEST = 7.1;
/** It slows down evenly from a run. A long way takes longer, but never more than so many seconds. */
const RUN_SPEED = 6;
const LONGEST_S = 1.2;
/** Before it stands, it skids for so long. */
const SKID_S = 0.4;
const BLEND_S = 0.12;
/** What it was doing when it had the cat turns into its last run within this time. */
const TURN_S = 0.25;
/** From the nose to the rump, and the room it needs around it to stand. */
const DOG_LENGTH = NOSE * 1.7;
const ROOM = 0.12;

/** The first clear ground on which the dog can stand, at best a short way on. */
function stopFrom(nose: number, solids: readonly Solid[]): number {
  const clear = (way: number) => {
    const x = nose + way;
    if (solids.some((o) => o.x < x + ROOM && o.x + o.w > x - DOG_LENGTH - ROOM)) return false;
    const { y, pose } = passing(x, solids.filter((o) => o.x < x));
    return y === 0 && pose.flat === 0;
  };
  const ways = Array.from({ length: Math.round(FARTHEST * 20) + 1 }, (_, i) => i / 20).filter(clear);
  return ways.sort((a, b) => Math.abs(a - 1.2) - Math.abs(b - 1.2))[0] ?? 0;
}

/** From 0 to 1, slowing down evenly. */
const slowing = (t: number) => 1 - (1 - Math.min(1, t)) ** 2;

/**
 * What happens once the dog has caught up. The simulation has stopped, so this only depends on the time since
 * then: the cat springs up onto the wall, and the dog stops below and barks up at it.
 */
export class Ending {
  private seconds = 0;
  /** Whether the dog began to bark during the time that was added last. */
  barks = false;
  private readonly way: number;
  private readonly stops: number;
  private readonly gravity: number;
  private readonly push: number;
  /** What the dog was doing, and the things that it still has to get past. */
  private readonly before: { y: number; pose: DogPose };
  private readonly ahead: Solid[];

  /** `from` is the bottom left corner of the cat as it was last drawn, `nose` where the dog's nose was. */
  constructor(private from: Point, private nose: number, street: readonly Solid[]) {
    const solids = street.filter((o) => o.x < nose + 12 && o.x + o.w > nose - 6);
    this.way = stopFrom(nose, solids);
    this.before = passing(nose, solids);
    this.ahead = solids.filter((o) => o.x < nose + this.way);
    this.stops = Math.min(LONGEST_S, Math.max(SKID_S, (2 * this.way) / RUN_SPEED));
    // The arc through the start, the highest point and the wall that takes exactly SPRING_S.
    const peak = Math.max(from.y, WALL_TOP) + CLEARS;
    this.gravity = ((Math.sqrt(2 * (peak - from.y)) + Math.sqrt(2 * (peak - WALL_TOP))) / SPRING_S) ** 2;
    this.push = Math.sqrt(2 * this.gravity * (peak - from.y));
  }

  advance(seconds: number): void {
    const before = barksBy(this.seconds - this.stops);
    this.seconds += seconds;
    this.barks = barksBy(this.seconds - this.stops) > before;
  }

  /** Just ahead of the dog's nose, so that the tail hangs down in front of it. */
  private get target(): number {
    return this.nose + this.way + 0.12;
  }

  /** Where the cat is, and how fast it rises, on the scale of a leap. */
  get cat(): Point & { vy: number; landed: boolean } {
    const t = Math.min(SPRING_S, this.seconds);
    const landed = this.seconds >= SPRING_S;
    return {
      x: this.from.x + ((this.target - this.from.x) * t) / SPRING_S,
      y: landed ? WALL_TOP : this.from.y + this.push * t - (this.gravity * t * t) / 2,
      vy: landed ? 0 : (this.push - this.gravity * t) * 0.8,
      landed,
    };
  }

  /** What the camera follows instead of the cat. */
  get camera(): number {
    return this.from.x + (this.target - this.from.x) * slowing(this.seconds / CAMERA_S);
  }

  /** The tail hangs down over the edge of the wall and swings. */
  get tail(): { angle: number; curl: number } {
    const swing = Math.sin((this.seconds * Math.PI * 2) / 1.6);
    return { angle: 4.1 + 0.22 * swing, curl: 0.5 + 0.9 * swing };
  }

  get dog(): { x: number; y: number; pose: DogPose } {
    const { seconds, stops } = this;
    const x = this.nose + this.way * slowing(seconds / stops);
    const part = (from: number) => Math.min(1, Math.max(0, (seconds - from) / BLEND_S));
    const run = passing(x, this.ahead);
    const turned = slowing(seconds / TURN_S);
    const y = this.before.y + (run.y - this.before.y) * turned;
    // It cannot skid before it is down on the ground.
    const down = Math.max(0, 1 - y / 0.1) * (1 - run.pose.flat);
    const skids = mix(mix(this.before.pose, run.pose, turned), SKID, part(stops - SKID_S) * down);
    return { x, y, pose: mix(skids, barking(Math.max(0, seconds - stops)), part(stops - BLEND_S)) };
  }

  /** Dust below the skidding feet, and three short lines before the mouth with every bark. */
  drawAround(ctx: CanvasRenderingContext2D, { px, py, scale }: View): void {
    const skid = (this.seconds - (this.stops - SKID_S)) / (SKID_S * 1.7);
    if (skid > 0 && skid < 1) {
      ctx.fillStyle = "#dfe7ff";
      ctx.globalAlpha = 0.5 * (1 - skid);
      const front = this.dog.x - 0.1;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const [x, y, r] = [px(front - i * 0.2 - 0.25 * skid * i), py(0.05 + 0.22 * skid * (1 + (i % 2) * 0.5)), (0.05 + 0.09 * skid) * scale];
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const bark = this.seconds > this.stops ? barkAt(this.seconds - this.stops) : null;
    if (bark === null) return;
    ctx.strokeStyle = "#f4f6ff";
    ctx.lineWidth = 0.035 * scale;
    ctx.globalAlpha = 1 - bark;
    ctx.beginPath();
    for (const angle of [0.35, 0.8, 1.25]) {
      const [x, y] = [this.dog.x - 0.1 + Math.cos(angle) * 0.1, 0.98 + Math.sin(angle) * 0.1];
      const [near, far] = [0.04 + 0.12 * bark, 0.14 + 0.16 * bark];
      ctx.moveTo(px(x + Math.cos(angle) * near), py(y + Math.sin(angle) * near));
      ctx.lineTo(px(x + Math.cos(angle) * far), py(y + Math.sin(angle) * far));
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
