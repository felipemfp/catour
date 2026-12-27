import type { Move } from "../game/types";

/** How far a finger travels, in CSS pixels, before it counts as a swipe. */
const SWIPE_DISTANCE = 24;

/** Turns finger movement into moves, one per swipe, without waiting for the finger to lift. */
export class SwipeReader {
  private starts = new Map<number, { x: number; y: number }>();

  down(id: number, x: number, y: number): void {
    this.starts.set(id, { x, y });
  }

  move(id: number, x: number, y: number): Move | null {
    const start = this.starts.get(id);
    if (!start) return null;
    const dx = x - start.x;
    const dy = y - start.y;
    if (Math.hypot(dx, dy) < SWIPE_DISTANCE) return null;
    this.starts.delete(id);
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "pounce" : "claw";
    return dy < 0 ? "leap" : "slip";
  }

  up(id: number, x: number, y: number): Move | null {
    const move = this.move(id, x, y);
    this.starts.delete(id);
    return move;
  }

  cancel(id: number): void {
    this.starts.delete(id);
  }
}

export function listenToSwipes(target: HTMLElement, onMove: (move: Move) => void): void {
  const reader = new SwipeReader();
  const send = (move: Move | null) => move && onMove(move);
  target.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    reader.down(e.pointerId, e.clientX, e.clientY);
  });
  target.addEventListener("pointermove", (e) => send(reader.move(e.pointerId, e.clientX, e.clientY)));
  target.addEventListener("pointerup", (e) => send(reader.up(e.pointerId, e.clientX, e.clientY)));
  target.addEventListener("pointercancel", (e) => reader.cancel(e.pointerId));
  // Older iOS versions still scroll or zoom from touch events despite `touch-action: none`.
  target.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
}
