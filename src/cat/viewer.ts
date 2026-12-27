import { initialState, step } from "../game/sim";
import type { Level, Phase, SimState } from "../game/types";
import { CatAnimator } from "./animator";
import { drawCat } from "./draw";
import { POSES } from "./poses";
import { solve } from "./rig";
import { sampleState } from "./sample";
import { Tail } from "./tail";

const HOLD = 96; // steps spent in each of the two phases
const LEAP_EVERY = 240;
const FLAT: Level = { id: "flat", length: Infinity, solids: [], dotRoute: [] };
const DEMO = "run, leap and land";

/** The cat alone: a run with leaps, or any two phases one after the other. */
export function showCat(canvas: HTMLCanvasElement): void {
  const phases = Object.keys(POSES);
  const from = select("From", [DEMO, ...phases]);
  const to = select("To", phases);
  const speed = document.createElement("input");
  Object.assign(speed, { type: "range", min: "0.1", max: "1.5", step: "0.1", value: "1" });
  const panel = document.createElement("div");
  panel.style.cssText = "position:fixed;inset:auto 0 0;display:flex;flex-wrap:wrap;gap:1rem;padding:1rem;color:#fff";
  panel.append(from.label, to.label, labelled("Speed", speed));
  document.body.replaceChildren(canvas, panel);

  const ctx = canvas.getContext("2d")!;
  const tail = new Tail();
  let cat = new CatAnimator();
  let state = initialState();
  let ticks = 0;
  let last = performance.now();

  const restart = () => {
    cat = new CatAnimator();
    tail.reset();
    state = initialState();
    ticks = 0;
    to.input.disabled = from.input.value === DEMO;
  };
  from.input.addEventListener("change", restart);
  to.input.addEventListener("change", restart);
  restart();

  const next = (steps: number): SimState => {
    if (from.input.value === DEMO) {
      for (let i = 0; i < steps; i++) state = step(state, state.tick % LEAP_EVERY === LEAP_EVERY - 1 ? ["leap"] : [], FLAT);
      return state;
    }
    const first = from.input.value as Phase;
    const second = to.input.value as Phase;
    const loops = Math.floor(ticks / (HOLD * 2));
    const at = ticks % (HOLD * 2);
    // Each loop starts where the last one ended, so the tail and the stride carry on.
    const pair = (s: SimState) => sampleState(second, HOLD, sampleState(first, HOLD, s));
    const end = pair(initialState());
    const start = { ...initialState(), tick: loops * HOLD * 2, x: end.x * loops, y: end.y * loops };
    return at < HOLD ? sampleState(first, at, start) : sampleState(second, at - HOLD, sampleState(first, HOLD, start));
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.1, (now - last) / 1000) * Number(speed.value);
    last = now;
    const before = Math.floor(ticks);
    ticks += seconds * 120;
    const shown = next(Math.floor(ticks) - before);

    const dpr = Math.min(3, devicePixelRatio || 1);
    const width = (canvas.width = Math.round(canvas.clientWidth * dpr));
    const height = (canvas.height = Math.round(canvas.clientHeight * dpr));
    const scale = Math.min(height / 2.6, width / 1.6);
    const floor = height * 0.75;
    ctx.fillStyle = "#c9d2e8";
    ctx.fillRect(0, 0, width, floor);
    ctx.fillStyle = "#11131c";
    ctx.fillRect(0, floor, width, height - floor);
    // Marks on the floor show whether the feet slide.
    ctx.fillStyle = "#5b6178";
    for (let m = -4; m < 5; m++) ctx.fillRect(width / 2 + (m - (shown.x % 1)) * scale, floor, 0.05 * scale, 0.03 * scale);

    const pose = cat.advance(shown, seconds);
    const skeleton = solve(pose);
    const points = tail.advance(skeleton, pose.tailCurl, shown.x, shown.y, seconds);
    drawCat(ctx, skeleton, points, pose.earsBack, width / 2, floor - (from.input.value === DEMO ? shown.y * scale : 0), scale);
  };
  requestAnimationFrame(frame);
}

function select(text: string, options: string[]) {
  const input = document.createElement("select");
  input.append(...options.map((o) => new Option(o)));
  return { input, label: labelled(text, input) };
}

function labelled(text: string, input: HTMLElement): HTMLLabelElement {
  const label = document.createElement("label");
  label.append(`${text} `, input);
  return label;
}
