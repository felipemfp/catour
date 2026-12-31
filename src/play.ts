import { type Kind, Sounds, soundsFor } from "./audio/sfx";
import { chase, startChase } from "./game/chase";
import { RunClock } from "./game/clock";
import { Coach, type Tip } from "./game/coach";
import { ticksAt } from "./game/pace";
import { initialState, step } from "./game/sim";
import type { Level, Move } from "./game/types";
import { listenToKeyboard } from "./input/keyboard";
import { listenToSwipes } from "./input/swipe";
import { offered } from "./levels";
import { graybox } from "./levels/graybox";
import { street } from "./levels/street";
import { training } from "./levels/training";
import { indoors } from "./render/apartment";
import { Scene } from "./render/scene";
import { Sharpness } from "./render/sharpness";
import { onTheStreet } from "./render/street";
import { recall, remember } from "./storage";
import { paintPastEdges } from "./ui/edges";
import { FinishScreen } from "./ui/finish";
import { FpsReadout } from "./ui/fps";
import { Hud, timeMs } from "./ui/hud";
import { LessonCard } from "./ui/lesson";
import { CHASE_RULE, Menu } from "./ui/menu";

const TRAINED = "catour.trained";
/** The id of the level that was played last. */
const LAST_LEVEL = "catour.level";
/** How long the cat sits at the end of the training before the menu comes. */
const TRAINED_MS = 1500;
/** The id of every chase, whatever its street. */
const CHASE = "chase-1";
/** How long the ending of a chase plays before the finish screen comes, in seconds. */
const CAUGHT_S = 1.5;
/** For the first chase of a visit. */
const CHASE_TIP: Tip = { from: 0, to: Infinity, text: CHASE_RULE };
const CHASE_TIP_MS = 4500;

paintPastEdges();
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const query = new URLSearchParams(location.search);
const asked = query.get("level");
const choices = offered(location.hostname);
/** `?level=` with the id of a level plays only that one, `graybox` being the old test level and `chase-1` the chase; `?box` shows the collision box; `?fps` measures the frames. */
const only: Level | null = asked === graybox.id ? graybox : choices.find((c) => c.level.id === asked)?.level ?? null;
const onlyChase = asked === CHASE;
const onlyOne = only !== null || onlyChase;
let chosen = Math.max(0, choices.findIndex((c) => c.level.id === recall(LAST_LEVEL)));
const main = (): Level => only ?? choices[chosen]!.level;
const choiceOf = (of: Level) => choices.find((c) => c.level === of);
/** One for the whole visit: the next level is drawn by the same machine. */
const sharpness = new Sharpness();
const livingRoom = indoors([{ name: "living room", from: 0 }]);
const sceneryOf = (of: Level) => (of.id === CHASE ? onTheStreet : choiceOf(of)?.scenery ?? livingRoom);
const newScene = (of: Level) => new Scene(canvas, sceneryOf(of), query.has("box"), sharpness);
const fps = query.has("fps") ? new FpsReadout(canvas) : null;
/** Matches the media query in index.html that shows the "rotate your phone" screen. */
const heldUpright = window.matchMedia("(orientation: portrait) and (pointer: coarse)");

/** Whether the next real run is a chase. */
let chasing = onlyChase;
let level = main();
let scene = newScene(level);
/** Leads through the training; null in a real run. */
let coach: Coach | null = null;
let clock = new RunClock();
let previous = initialState();
let state = previous;
let pending: Move[] = [];
/** How many runs of each level there were on this visit, by its id: every chase has a street of its own. */
const runs = new Map<string, number>();
const runNumber = () => runs.get(level.id) ?? 0;
function countRun(): void {
  runs.set(level.id, runNumber() + 1);
  hud.showRun(runNumber());
}
let lastFrame = 0;
let finishedAt = 0;
/** How many seconds of the ending of a chase were shown. */
let ending = 0;

const sounds = new Sounds();
const lesson = new LessonCard();
const waiting = () => document.hidden || heldUpright.matches || menu.isOpen;

/** Kept here as well, because a browser that blocks storage would start the training forever. */
let trained = recall(TRAINED) !== null;
function markTrained(): void {
  trained = true;
  remember(TRAINED, "1");
}

/** Puts the cat at the beginning of the training, or of a real run. */
function begin(trains: boolean): void {
  const flees = chasing && !trains;
  const next = trains ? training : flees ? street(Math.floor(Math.random() * 2 ** 32)) : main();
  if (next !== level) scene = newScene(next);
  level = next;
  coach = trains ? new Coach(training.lessons) : null;
  document.body.dataset.playing = trains ? "training" : flees ? "chase" : "run";
  clock = flees ? new RunClock(ticksAt) : new RunClock();
  previous = state = flees ? startChase() : initialState();
  ending = 0;
  pending = [];
  scene.reset();
  fps?.restart();
  sounds.hush();
  lesson.show(null);
  finish.hide();
}

function startRun(): void {
  begin(false);
  countRun();
}

function play(): void {
  chasing = onlyChase;
  if (trained && !onlyOne && choices.length > 1) return menu.openLevels(chosen);
  setOff();
}

function playChase(): void {
  chasing = true;
  setOff();
}

/** Somebody new gets the training first. */
function setOff(): void {
  menu.leave();
  if (trained || only === graybox) startRun();
  else begin(true);
}

function choose(index: number): void {
  chosen = index;
  remember(LAST_LEVEL, main().id);
  startRun();
}

function restart(): void {
  if (menu.isPause) menu.close();
  if (waiting() || finish.busy) return;
  if (isEnding()) return showFinish();
  menu.goFullscreen();
  begin(coach !== null);
  if (!coach) countRun();
}

/** What comes after the level that was played: another one, or the choice of all of them after the last. */
function nextName(): string | null {
  if (chasing || onlyOne || choices.length < 2) return null;
  const next = choices[chosen + 1];
  return next ? `Next: ${next.name}` : "Choose a level";
}

function goOn(): void {
  if (waiting() || finish.busy) return;
  if (chosen + 1 < choices.length) {
    menu.goFullscreen();
    choose(chosen + 1);
  } else {
    begin(false);
    menu.openLevels(chosen);
  }
}

function skipTraining(): void {
  markTrained();
  startRun();
}

function train(): void {
  if (isEnding()) return showFinish();
  begin(true);
}

function openStart(): void {
  if (finish.busy) return;
  if (isEnding()) {
    menu.close();
    return showFinish();
  }
  chasing = onlyChase;
  begin(false);
  menu.open("start");
}

function pause(): void {
  // The ending of a chase can be paused as well.
  if (menu.isOpen || finish.isOpen || (state.phase === "finished" && !state.dog)) return;
  sounds.hush();
  menu.open("pause", state.dog !== undefined);
}

function toggleMute(): void {
  sounds.toggleMute();
  showSound();
}

function toggleSound(kind: Kind): void {
  sounds.toggle(kind);
  showSound();
}

function showSound(): void {
  hud.showMuted(sounds.muted);
  menu.showSound(sounds);
}

function onMove(move: Move): void {
  if (!waiting()) pending.push(move);
}

/** Runs the steps that are due. In the training, time may stand still. */
function advance(target: number): void {
  while (state.tick < target && state.phase !== "finished") {
    const moves = coach ? coach.filter(state, pending) : pending;
    if (!moves) {
      if (pending.length) lesson.refuse(pending[0]!);
      pending = [];
      previous = state;
      clock.holdAt(state.tick);
      return;
    }
    previous = state;
    state = (state.dog ? chase : step)(state, moves, level);
    pending = [];
    for (const sound of soundsFor(previous, state)) sounds.play(sound);
    if (state.phase === "finished") {
      previous = state;
      finishedAt = performance.now();
      if (coach) markTrained();
      else if (!state.dog) showFinish();
    }
  }
}

/** The dog has the cat, but the finish screen is not there yet. Leaving now would lose a run for the top 5. */
const isEnding = () => state.dog !== undefined && state.phase === "finished" && !finish.isOpen;

function showFinish(): void {
  const name = state.dog ? "Chase" : choiceOf(level)?.name ?? "Test level";
  finish.show(state, runNumber(), level.id, name, nextName());
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const seconds = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (waiting()) {
    clock.pause();
    fps?.pause();
    sharpness.pause();
    pending = [];
    if (menu.isOpen && !document.hidden) sounds.keepMusicUp("calm");
    else sounds.stopMusic();
    // The start menu shows the cat sitting and waiting; the pause menu a still picture.
    if (menu.isPause) scene.draw(level, state, state, 1, 0);
    else if (menu.isOpen) scene.draw(level, resting, resting, 1, seconds);
    return;
  }
  const began = performance.now();
  const running = state.phase !== "finished";
  sounds.keepMusicUp("chase");
  const target = clock.frame(now);
  advance(target);
  if (coach) {
    const { x } = state;
    lesson.show(coach.waiting(state) ?? training.tips.find((tip) => x >= tip.from && x < tip.to) ?? null);
    if (!running && began - finishedAt > TRAINED_MS) menu.open("trained", chasing);
  }
  if (state.dog) lesson.show(running && runNumber() === 1 && timeMs(state) < CHASE_TIP_MS ? CHASE_TIP : null);
  // Counted in frames, so that it waits in the pause menu and while the page is hidden.
  if (isEnding() && (ending += seconds) >= CAUGHT_S) showFinish();
  scene.draw(level, previous, state, Math.max(0, clock.exactTick - target), seconds);
  if (scene.barks && isEnding()) sounds.play("bark");
  hud.update(state);
  if (!running) return sharpness.pause();
  sharpness.frame(now);
  fps?.frame(now, performance.now() - began, state, state.phase === "finished");
}
const resting = { ...initialState(), phase: "finished" as const };

const hud = new Hud({
  onRestart: restart,
  onMute: toggleMute,
  onMuteKey: () => finish.typing || toggleMute(), // M can be one of the initials
  onPause: () => (menu.isPause ? menu.close() : pause()),
  onSkip: skipTraining,
});
const menu = new Menu({ play, chase: playChase, choose, resume: () => {}, restart, train, quit: openStart, toggleSound }, choices, !onlyOne);
const finish = new FinishScreen(restart, goOn, openStart);
showSound();
listenToKeyboard(onMove);
listenToSwipes(canvas, onMove);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || menu.isOpen) return;
  // Or the menu that this opens would take the same key press as its own.
  event.preventDefault();
  if (event.repeat) return;
  if (finish.isOpen) openStart();
  else pause();
});
// The browser stops drawing a hidden page, so the time away must be dropped here.
document.addEventListener("visibilitychange", () => {
  clock.pause();
  fps?.pause();
  if (!document.hidden) return;
  pause();
  sounds.stopMusic();
});
// Both ways: a key can close the menu while the "rotate your phone" screen hides it.
heldUpright.addEventListener("change", () => {
  pause();
  menu.focus();
});
// Often an accidental gesture.
document.addEventListener("fullscreenchange", () => document.fullscreenElement || pause());
begin(false);
menu.open("start");
requestAnimationFrame(frame);
