import { CatAnimator } from "../cat/animator";
import { drawCat } from "../cat/draw";
import { solve } from "../cat/rig";
import { Tail } from "../cat/tail";
import { CAT_WIDTH, height } from "../game/collide";
import { LaserDot } from "./dot";
import type { Level, SimState } from "../game/types";

const VIEW_HEIGHT = 6; // metres visible from top to bottom
const FLOOR_DEPTH = 1; // metres of floor below the cat
const CAT_AT = 0.25; // how far across the screen the cat stays
const HEADROOM = 2.4; // the camera rises once the cat is higher than this

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private cameraY = 0;
  private cat = new CatAnimator();
  private tail = new Tail();
  private dot = new LaserDot();

  constructor(private canvas: HTMLCanvasElement, private showBox = false) {
    this.ctx = canvas.getContext("2d")!;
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
    const box = (x: number, y: number, w: number, h: number) =>
      ctx.fillRect(px(x), py(y + h), w * scale, h * scale);

    ctx.fillStyle = "#c9d2e8";
    ctx.fillRect(0, 0, width, pixels);
    ctx.fillStyle = "#b9c4df";
    for (let x = Math.floor(left / 5) * 5; x < right; x += 5) box(x, 1.2, 1.6, 2.4);

    ctx.fillStyle = "#11131c";
    ctx.fillRect(0, py(0), width, pixels - py(0));
    for (const o of level.solids) {
      if (o.x > right || o.x + o.w < left) continue;
      ctx.fillStyle = o.clingable ? "#6a3f63" : "#11131c";
      box(o.x, o.y, o.w, o.h);
    }
    ctx.fillStyle = "#4f8a5b";
    box(level.length, 0, 0.15, 10);

    const pose = this.cat.advance({ ...state, x: catX, y: catY }, seconds);
    const skeleton = solve(pose);
    const tail = this.tail.advance(skeleton, pose.tailCurl, catX, catY, seconds);
    drawCat(ctx, skeleton, tail, pose.earsBack, px(catX + CAT_WIDTH / 2), py(catY), scale);
    this.dot.draw(ctx, level, state, catX, seconds, { px, py, right, scale });
    if (this.showBox) {
      const tall = height(state.phase);
      ctx.strokeStyle = "#d8344f";
      ctx.lineWidth = 2;
      ctx.strokeRect(px(catX), py(catY + tall), CAT_WIDTH * scale, tall * scale);
    }
  }

  private fit() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const pixels = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== pixels) {
      this.canvas.width = width;
      this.canvas.height = pixels;
    }
    return { width, pixels };
  }
}
