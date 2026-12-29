import { CatAnimator } from "../cat/animator";
import { drawCat } from "../cat/draw";
import { solve } from "../cat/rig";
import { Tail } from "../cat/tail";
import { CAT_WIDTH, height } from "../game/collide";
import { vacuumsNow } from "../game/sim";
import { drawBackground, drawBehind, drawFloor, drawGoal, drawSolid, drawVacuum, type Room } from "./apartment";
import { LaserDot } from "./dot";
import type { Furniture } from "../levels/apartment";
import type { Level, SimState } from "../game/types";

const VIEW_HEIGHT = 6; // metres visible from top to bottom
const FLOOR_DEPTH = 1; // metres of floor below the cat
const CAT_AT = 0.25; // how far across the screen the cat stays
const HEADROOM = 2.4; // the camera rises once the cat is higher than this
/** Canvas pixels per CSS pixel. Phones have up to 3, but that is over twice the work of 2 and hard to tell apart. */
const SHARPEST = 2;

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private cameraY = 0;
  private cat = new CatAnimator();
  private tail = new Tail();
  private dot = new LaserDot();

  constructor(private canvas: HTMLCanvasElement, private rooms: readonly Room[], private showBox = false) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  reset(): void {
    this.cameraY = 0;
    this.cat = new CatAnimator();
    this.tail.reset();
    this.dot.reset();
  }

  /** `between` runs from 0 (previous step) to 1 (current step). */
  draw(level: Level, previous: SimState, state: SimState, between: number, seconds: number): void {
    const { ctx } = this;
    const { width, pixels } = this.fit();
    const scale = pixels / VIEW_HEIGHT;
    const catX = previous.x + (state.x - previous.x) * between;
    const catY = previous.y + (state.y - previous.y) * between;
    const wanted = Math.max(0, catY - HEADROOM);
    this.cameraY += (wanted - this.cameraY) * (1 - Math.exp(-8 * seconds));

    const left = catX - (width / scale) * CAT_AT;
    const right = left + width / scale;
    const px = (x: number) => (x - left) * scale;
    const py = (y: number) => pixels - (y - this.cameraY + FLOOR_DEPTH) * scale;
    const view = { px, py, left, right, scale, width, pixels };

    drawBackground(ctx, view, this.rooms);
    // Some levels end high up.
    const under = level.solids.filter((o) => o.y === 0 && !o.clingable && o.x <= level.length && o.x + o.w > level.length);
    drawGoal(ctx, view, level.length, Math.max(0, ...under.map((o) => o.h)));
    drawFloor(ctx, view);
    // A little wider than the screen, because decoration can stick out of its solid.
    const visible = level.solids.filter((o) => o.x < right + 1 && o.x + o.w > left - 1);
    for (const o of visible) if ("look" in o) drawBehind(ctx, o as Furniture, view);
    for (const o of visible) drawSolid(ctx, o, view);
    const before = vacuumsNow(previous, level);
    vacuumsNow(state, level).forEach((o, i) => {
      const x = before[i]!.x + (o.x - before[i]!.x) * between;
      if (x < right && x + o.w > left) drawVacuum(ctx, { ...o, x }, view);
    });

    const pose = this.cat.advance({ ...state, x: catX, y: catY }, seconds);
    const skeleton = solve(pose);
    const tail = this.tail.advance(skeleton, pose.tailCurl, catX, catY, seconds);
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
    const dpr = Math.min(SHARPEST, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const pixels = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== pixels) {
      this.canvas.width = width;
      this.canvas.height = pixels;
    }
    return { width, pixels };
  }
}
