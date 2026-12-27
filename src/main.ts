import { CAT_WIDTH, height } from "./game/collide";
import { RunClock } from "./game/clock";
import { initialState, step } from "./game/sim";
import type { Level, Move } from "./game/types";
import { listenToKeyboard } from "./input/keyboard";

const VIEW_HEIGHT = 6; // metres visible from top to bottom
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

const level: Level = {
  id: "obstacles",
  length: 60,
  solids: [
    { x: 14, y: 0, w: 1, h: 0.4 },
    { x: 26, y: 0, w: 1.5, h: 1.6, clingable: true },
    { x: 38, y: 0.2, w: 3, h: 1 },
  ],
  dotRoute: [],
};
const clock = new RunClock();
let previous = initialState();
let state = previous;
let pending: Move[] = [];
listenToKeyboard((move) => pending.push(move));

document.addEventListener("visibilitychange", () => clock.pause());

function frame(now: number): void {
  const target = clock.frame(now);
  while (state.tick < target) {
    previous = state;
    state = step(state, pending, level);
    pending = [];
  }
  draw(clock.exactTick - target);
  requestAnimationFrame(frame);
}

function draw(between: number): void {
  const dpr = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * dpr);
  const pixels = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== width || canvas.height !== pixels) {
    canvas.width = width;
    canvas.height = pixels;
  }
  const scale = pixels / VIEW_HEIGHT;
  const floor = pixels - scale;
  const flat = height(state.phase);
  const catY = previous.y + (state.y - previous.y) * between;
  const catX = previous.x + (state.x - previous.x) * between;
  const left = catX - (width / scale) * 0.25;

  ctx.fillStyle = "#c9d2e8";
  ctx.fillRect(0, 0, width, pixels);
  ctx.fillStyle = "#b3bfdb";
  for (let x = Math.floor(left / 4) * 4; x < left + width / scale; x += 4) {
    ctx.fillRect((x - left) * scale, floor - 3 * scale, scale, 3 * scale);
  }
  ctx.fillStyle = "#11131c";
  ctx.fillRect(0, floor, width, pixels - floor);
  for (const o of level.solids) {
    ctx.fillRect((o.x - left) * scale, floor - (o.y + o.h) * scale, o.w * scale, o.h * scale);
  }
  ctx.fillStyle = "#d8344f";
  ctx.fillRect((catX - left) * scale, floor - (catY + flat) * scale, CAT_WIDTH * scale, flat * scale);
}

requestAnimationFrame(frame);
