import type { View } from "./scenery";

/** Canvas pixels. Narrow enough to need little memory, wide enough that a few of them fill the screen. */
const WIDE = 256;

/**
 * A sky that gets lighter towards the horizon, which is `horizon` of the way down. Painting a gradient over the
 * whole screen was more than half the work of a frame where the browser draws without a graphics card. So a piece
 * of it is painted once for each height of the screen, and copied side by side.
 */
export function nightSky(high: string, low: string, horizon: number) {
  const paint = (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, width: number, pixels: number) => {
    const sky = ctx.createLinearGradient(0, 0, 0, pixels);
    sky.addColorStop(0, high);
    sky.addColorStop(horizon, low);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, pixels);
  };
  let piece: OffscreenCanvas | null = null;

  return (ctx: CanvasRenderingContext2D, { width, pixels }: Pick<View, "width" | "pixels">): void => {
    if (piece?.height !== pixels) {
      piece = typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(WIDE, pixels);
      const inside = piece?.getContext("2d", { alpha: false });
      if (inside) paint(inside, WIDE, pixels);
      else piece = null;
      // When the graphics driver restarts, the browser empties the piece and says nothing else.
      piece?.addEventListener("contextlost", () => (piece = null));
    }
    // Older browsers, and the pictures that are drawn when building.
    if (!piece) return paint(ctx, width, pixels);
    for (let x = 0; x < width; x += WIDE) ctx.drawImage(piece, x, 0);
  };
}
