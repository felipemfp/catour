import { Sounds, soundsFor } from "./audio/sfx";
import { RunClock } from "./game/clock";
import { initialState, step } from "./game/sim";
import type { Move } from "./game/types";
import { listenToKeyboard } from "./input/keyboard";
import { listenToSwipes } from "./input/swipe";
import { apartment, ROOMS } from "./levels/apartment";
import { graybox } from "./levels/graybox";
import { Scene } from "./render/scene";
import { FinishScreen } from "./ui/finish";
import { FpsReadout } from "./ui/fps";
import { Hud } from "./ui/hud";
import { StartScreen } from "./ui/start";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const query = new URLSearchParams(location.search);
/** `?level=graybox` plays the old test level; `?box` shows the collision box; `?fps` measures the frames. */
const level = query.get("level") === "graybox" ? graybox : apartment;
const scene = new Scene(canvas, level === apartment ? ROOMS : [{ name: "living room", from: 0 }], query.has("box"));
const fps = query.has("fps") ? new FpsReadout(canvas) : null;
/** Matches the media query in index.html that shows the "rotate your phone" screen. */
const heldUpright = window.matchMedia("(orientation: portrait) and (pointer: coarse)");

let clock = new RunClock();
let previous = initialState();
let state = previous;
let pending: Move[] = [];
let run = 0;
let lastFrame = 0;

const sounds = new Sounds();
const start = new StartScreen();
const paused = () => document.hidden || heldUpright.matches || start.open;

function restart(): void {
  if (paused() || finish.busy) return;
  clock = new RunClock();
  previous = state = initialState();
  pending = [];
  scene.reset();
  fps?.restart();
  hud.showRun(++run);
  finish.hide();
}

function toggleMute(): void {
  sounds.toggleMute();
  hud.showMuted(sounds.muted);
}

function muteKey(): void {
  if (!finish.typing) toggleMute(); // M can be one of the initials
}

function onMove(move: Move): void {
  if (!paused()) pending.push(move);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (paused()) {
    clock.pause();
    fps?.pause();
    pending = [];
    return;
  }
  const began = performance.now();
  const running = state.phase !== "finished";
  sounds.keepMusicUp();
  const target = clock.frame(now);
  while (state.tick < target && state.phase !== "finished") {
    previous = state;
    state = step(state, pending, level);
    pending = [];
    for (const sound of soundsFor(previous, state)) sounds.play(sound);
    if (state.phase === "finished") {
      previous = state;
      finish.show(state, run);
    }
  }
  scene.draw(level, previous, state, clock.exactTick - target, Math.min(0.1, (now - lastFrame) / 1000));
  lastFrame = now;
  hud.update(state);
  if (running) fps?.frame(now, performance.now() - began, state.phase === "finished");
}

const hud = new Hud(restart, toggleMute, muteKey);
hud.showMuted(sounds.muted);
const finish = new FinishScreen(level.id, restart);
hud.showRun(++run);
listenToKeyboard(onMove);
listenToSwipes(canvas, onMove);
// The browser stops drawing a hidden page, so the time away must be dropped here.
document.addEventListener("visibilitychange", () => {
  clock.pause();
  fps?.pause();
});
requestAnimationFrame(frame);
