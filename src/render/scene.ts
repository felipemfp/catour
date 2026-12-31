import { CatAnimator } from "../cat/animator";
import { drawCat } from "../cat/draw";
import { solve } from "../cat/rig";
import { Tail } from "../cat/tail";
import { drawDog } from "../dog/draw";
import { Follower } from "../dog/path";
import type { DogPose } from "../dog/poses";
import { CAT_WIDTH, height } from "../game/collide";
import { vacuumsNow } from "../game/sim";
import { drawVacuum } from "./apartment";
import { LaserDot } from "./dot";
import { Ending } from "./ending";
import type { Scenery } from "./scenery";
import { Sharpness } from "./sharpness";
import type { Level, SimState } from "../game/types";

const VIEW_HEIGHT = 6; // metres visible from top to bottom
const FLOOR_DEPTH = 1; // metres of floor below the cat
const CAT_AT = 0.25; // how far across the screen the cat stays, if the scenery does not say otherwise
export const HEADROOM = 2.4; // the camera rises once the cat is higher than this, if the scenery does not say otherwise

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private cameraY = 0;
  private cat = new CatAnimator();
  private tail = new Tail();
  private dot = new LaserDot();
  private dog = new Follower();
  /** The level that was drawn last, and how high it ends. */
  private level: Level | null = null;
  private end = 0;
  /** Only once the dog has caught up with the cat. */
  private ending: Ending | null = null;

  constructor(private canvas: HTMLCanvasElement, private scenery: Scenery, private showBox = false, private sharpness = new Sharpness()) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  reset(): void {
    this.cameraY = 0;
    this.cat = new CatAnimator();
    this.tail.reset();
    this.dot.reset();
    this.dog = new Follower();
    this.ending = null;
  }

  /** Whether the dog begins to bark in the picture that was drawn last. Its sound belongs to that moment. */
  get barks(): boolean {
    return this.ending?.barks ?? false;
  }

  /** `between` runs from 0 (previous step) to 1 (current step). */
  draw(level: Level, previous: SimState, state: SimState, between: number, seconds: number): void {
    const { ctx, scenery } = this;
    const { width, pixels } = this.fit();
    const scale = pixels / VIEW_HEIGHT;
    let catX = previous.x + (state.x - previous.x) * between;
    let catY = previous.y + (state.y - previous.y) * between;
    const gap = state.dog && (previous.dog ?? state.dog).gap + (state.dog.gap - (previous.dog ?? state.dog).gap) * between;
    let dog: { x: number; y: number; pose: DogPose } | null = gap === undefined ? null : this.dog.follow(catX - gap, gap, level.solids, this.ending ? 0 : seconds);
    if (state.phase !== "finished" || !state.dog) this.ending = null;
    else {
      this.ending ??= new Ending({ x: catX, y: catY }, catX - gap!, level.solids);
      this.ending.advance(seconds);
      ({ x: catX, y: catY } = this.ending.cat);
      dog = this.ending.dog;
    }
    const { ending } = this;
    const wanted = Math.max(0, catY - (scenery.headroom ?? HEADROOM));
    this.cameraY += (wanted - this.cameraY) * (1 - Math.exp(-8 * seconds));

    const left = (ending?.camera ?? catX) - (width / scale) * (scenery.catAt ?? CAT_AT);
    const right = left + width / scale;
    const px = (x: number) => (x - left) * scale;
    const py = (y: number) => pixels - (y - this.cameraY + FLOOR_DEPTH) * scale;
    const view = { px, py, left, right, scale, width, pixels };

    scenery.background(ctx, view);
    // Some levels end high up.
    if (level !== this.level) {
      const under = level.solids.filter((o) => o.y === 0 && !o.clingable && o.x <= level.length && o.x + o.w > level.length);
      [this.level, this.end] = [level, Math.max(0, ...under.map((o) => o.h))];
    }
    scenery.goal(ctx, view, level.length, this.end);
    scenery.floor(ctx, view);
    // A little wider than the screen, because decoration can stick out of its solid.
    const visible = level.solids.filter((o) => o.x < right + 1 && o.x + o.w > left - 1);
    for (const o of visible) scenery.behind(ctx, o, view);
    if (dog) { // behind the front of all things, but never inside one
      drawDog(ctx, dog.pose, px(dog.x), py(dog.y), scale);
      ending?.drawAround(ctx, view);
    }
    for (const o of visible) scenery.solid(ctx, o, view);
    const before = vacuumsNow(previous, level);
    vacuumsNow(state, level).forEach((o, i) => {
      const x = before[i]!.x + (o.x - before[i]!.x) * between;
      if (x < right && x + o.w > left) drawVacuum(ctx, { ...o, x }, view);
    });

    const { landed = true, vy = state.vy } = ending?.cat ?? {};
    const pose = this.cat.advance({ ...state, x: catX, y: catY, vy, phase: landed ? state.phase : "air" }, seconds);
    const skeleton = solve(pose);
    if (ending && landed) skeleton.tailAngle = ending.tail.angle;
    const tail = this.tail.advance(skeleton, ending && landed ? ending.tail.curl : pose.tailCurl, catX, catY, seconds);
    drawCat(ctx, skeleton, tail, pose.earsBack, px(catX + CAT_WIDTH / 2), py(catY), scale);
    this.dot.draw(ctx, level, state, catX, seconds, view);
    if (this.showBox) {
      const tall = height(state.phase);
      ctx.strokeStyle = "#d8344f";
      ctx.lineWidth = 2;
      ctx.strokeRect(px(catX), py(catY + tall), CAT_WIDTH * scale, tall * scale);
    }
  }

  private fit() {
    const dpr = Math.min(this.sharpness.most, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const pixels = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== pixels) {
      this.canvas.width = width;
      this.canvas.height = pixels;
    }
    return { width, pixels };
  }
}
