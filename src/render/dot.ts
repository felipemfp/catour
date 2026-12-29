import { dotPosition, freeHeight } from "../game/dot";
import { CAT_WIDTH } from "../game/collide";
import type { Level, Point, SimState } from "../game/types";

const RED = "255, 43, 61";
const FLASH_SECONDS = 0.35;
/** How long the dot takes to dart from the cat to its new place, in seconds. */
const DART_SECONDS = 0.18;
/** How quickly the dot slides up and down the sides of things: this share of the way per second, at first. */
const SLIDE = 40;

/** Draws the laser dot, its dart away from the cat, and the flash when it is caught. */
export class LaserDot {
  private seen: SimState["dot"] | null = null;
  private from: Point | null = null;
  private sinceDart = 1;
  private flash: Point | null = null;
  private sinceFlash = 1;
  private last: Point | null = null;
  private height: number | null = null;

  reset(): void {
    this.seen = this.from = this.flash = this.last = this.height = null;
    this.sinceDart = this.sinceFlash = 1;
  }

  /** `px` and `py` turn metres into pixels; `right` is the last visible metre, `pixels` the height of the picture. */
  draw(
    ctx: CanvasRenderingContext2D, level: Level, state: SimState, catX: number, seconds: number,
    view: { px: (x: number) => number; py: (y: number) => number; right: number; scale: number; pixels: number },
  ): void {
    this.sinceDart += seconds;
    this.sinceFlash += seconds;
    // The lead changes slowly except when the dot escapes, after a catch or a miss.
    if (this.seen && state.dot.lead - this.seen.lead > 2) {
      this.from = this.last;
      this.sinceDart = 0;
      if (state.dot.catches > this.seen.catches) {
        // Where it was caught. What was drawn may still be sliding there.
        this.flash = this.from = dotPosition(this.seen.lead, catX + CAT_WIDTH / 2, level) ?? this.last;
        this.sinceFlash = 0;
      }
    }
    this.seen = state.dot;

    if (this.flash && this.sinceFlash < FLASH_SECONDS) this.burst(ctx, this.flash, view);
    const at = dotPosition(state.dot.lead, catX + CAT_WIDTH / 2, level);
    if (!at) return;
    // Off screen, a smaller glow at the edge shows the height the dot will come in at.
    const edge = view.right - 0.15;
    let { x, y } = at;
    if (x > edge) y = freeHeight(edge, y, level);
    if (this.from && this.sinceDart < DART_SECONDS) {
      const t = this.sinceDart / DART_SECONDS;
      x = this.from.x + (x - this.from.x) * t;
      y = this.from.y + (y - this.from.y) * t;
    } else if (this.height !== null) {
      y = this.height + (y - this.height) * (1 - Math.exp(-SLIDE * seconds));
    }
    this.height = y;
    this.last = { x, y };
    const size = Math.min(1, 0.5 + Math.max(0, edge - x) / 2);
    const margin = 0.15 * view.scale;
    const down = Math.max(margin, Math.min(view.pixels - margin, view.py(y)));
    this.glow(ctx, view.px(Math.min(edge, x)), down, size * view.scale);
  }

  private glow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    const radius = 0.42 * size;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, "#fff");
    light.addColorStop(0.12, "#ffd9dc");
    light.addColorStop(0.2, `rgb(${RED})`);
    light.addColorStop(0.32, `rgba(${RED}, 0.45)`);
    light.addColorStop(1, `rgba(${RED}, 0)`);
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  private burst(
    ctx: CanvasRenderingContext2D, { x, y }: Point,
    { px, py, scale }: { px: (x: number) => number; py: (y: number) => number; scale: number },
  ): void {
    const t = this.sinceFlash / FLASH_SECONDS;
    ctx.strokeStyle = `rgba(${RED}, ${1 - t})`;
    ctx.lineWidth = 0.12 * scale * (1 - t);
    ctx.beginPath();
    ctx.arc(px(x), py(y), (0.2 + 0.9 * t) * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
}
