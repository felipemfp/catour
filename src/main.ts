import { RunClock } from "./game/clock";
import { initialState, step } from "./game/sim";
import type { Level } from "./game/types";

const VIEW_HEIGHT = 6; // metres visible from top to bottom
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

const level: Level = { id: "empty", length: Infinity, solids: [], dotRoute: [] };
const clock = new RunClock();
let previous = initialState();
let state = previous;

document.addEventListener("visibilitychange", () => clock.pause());

function frame(now: number): void {
  const target = clock.frame(now);
  while (state.tick < target) {
    previous = state;
    state = step(state, [], level);
  }
  draw(clock.exactTick - target);
  requestAnimationFrame(frame);
}

function draw(between: number): void {
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * dpr);
  const height = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const scale = height / VIEW_HEIGHT;
  const floor = height - scale;
  const catX = previous.x + (state.x - previous.x) * between;
  const left = catX - (width / scale) * 0.25;

  ctx.fillStyle = "#c9d2e8";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#b3bfdb";
  for (let x = Math.floor(left / 4) * 4; x < left + width / scale; x += 4) {
    ctx.fillRect((x - left) * scale, floor - 3 * scale, scale, 3 * scale);
  }
  ctx.fillStyle = "#11131c";
  ctx.fillRect(0, floor, width, height - floor);
  ctx.fillRect((catX - left) * scale, floor - 0.3 * scale, 0.5 * scale, 0.3 * scale);
}

requestAnimationFrame(frame);
