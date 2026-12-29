import { CAT_HEIGHT, CAT_WIDTH, FLAT_HEIGHT, height, overlapsSolid, supported, sweepX, sweepY } from "./collide";
import { advanceDot, FULL_LEAD } from "./dot";
import { TICKS_PER_SECOND, type Level, type Move, type Phase, type SimState, type Solid, type Vacuum } from "./types";

const DT = 1 / TICKS_PER_SECOND;

// Speeds in metres per second, accelerations in metres per second squared.
const RUN_SPEED = 6;
const GROUND_ACCEL = 12;
/** Only used to recover from a wall kick; nothing else adds speed in the air. */
const KICK_RECOVERY = 20;
const GRAVITY = 28;
const MAX_FALL = 20;
const LEAP_SPEED = 8.5;
/** Even from a standstill a leap pushes forward this fast, or a cat at a wall would hop on the spot. */
const LEAP_PUSH = 3;
const KICK_BACK_SPEED = 3;
const DROP_SPEED = 12;
const POUNCE_SPEED = 11;
const POUNCE_ACCEL = 60;
const SLIP_SPEED = 5;
const SLIP_DRAG = 2;
const BRAKE_SPEED = 2;
const BRAKE_DRAG = 20;
const STUMBLE_SPEED = 1.5;
const CLIMB_SPEED = 2.5;
const CLIMB_OUT_SPEED = 2;
const SQUEEZE_SPEED = 1.2;
/** Faster than running and slower than a sprint, so staying on is worth it. */
export const VACUUM_SPEED = 9;
/** How fast the cat moves to the middle of a vacuum. */
const SHUFFLE_SPEED = 2;

// Durations in steps.
const STUMBLE = 48;
const SLIP = 60;
const POUNCE = 36;
const POUNCE_REST = 90;
const BRAKE = 42;
const WALL = 18;
/** Claws catch in fabric, so there is time to see it and press Claw, even for somebody new. */
const FABRIC_WALL = 72;
const CLING = 120;
const BUFFER = 12;
const EDGE_GRACE = 10;

/** How far ahead to look when checking whether something is touching the cat's front. */
const REACH = 0.02;
/** A jump that misses a ledge by less than this many metres still makes it. */
const LEDGE_HELP = 0.15;
/** Below this speed, touching a wall in the air does not count as hitting it. */
const IMPACT_SPEED = 1;
/** Share of the speed above running pace that survives a landing. */
const LANDING_KEEPS = 0.5;
/** After this many hits on one wall the cat drops and climbs it, so mashing cannot trap it there. */
const WALL_TRIES = 3;

export function initialState(): SimState {
  return {
    tick: 0, x: 0, y: 0, vx: 0, vy: 0, phase: "run", phaseTicks: 0, facing: 1,
    buffered: null, pounceRest: 0, wallX: -1, wallHits: 0, edgeGrace: 0, kicked: false,
    dot: { lead: FULL_LEAD, catches: 0 },
    vacuum: null,
  };
}

function enter(s: SimState, phase: Phase): void {
  s.phase = phase;
  s.phaseTicks = 0;
}

function towards(value: number, target: number, change: number): number {
  return value < target ? Math.min(target, value + change) : Math.max(target, value - change);
}

const isDriving = (s: SimState, level: Level) => s.vacuum !== null && s.vacuum.x < level.vacuums![s.vacuum.at]!.to;

/** Where every vacuum of the level is now. */
export function vacuumsNow(s: SimState, level: Level): Vacuum[] {
  return (level.vacuums ?? []).map((o, i) => {
    if (!s.vacuum || i > s.vacuum.at) return o;
    return { ...o, x: i === s.vacuum.at ? s.vacuum.x : o.to };
  });
}

/** Advances the run by one step. Pure: the same inputs always give the same result. */
export function step(state: SimState, moves: Move[], level: Level): SimState {
  if (state.phase === "finished") return state;
  if (!level.vacuums?.length) return advance(state, moves, level, null);
  // A parked vacuum is a thing like any other. A driving one only catches a cat that comes down on it.
  const driving = isDriving(state, level) ? state.vacuum!.at : -1;
  const vacuum = driving < 0 ? state.vacuum
    : { at: driving, x: Math.min(level.vacuums[driving]!.to, state.vacuum!.x + VACUUM_SPEED * DT) };
  const now = vacuumsNow({ ...state, vacuum }, level);
  const parked = { ...level, solids: [...level.solids, ...now.filter((_, i) => i !== driving)] };
  const s = advance({ ...state, vacuum }, moves, parked, now[driving] ?? null);
  const under = now.findIndex((o) => s.y === o.y + o.h && s.x + CAT_WIDTH > o.x && s.x < o.x + o.w);
  const lands = under === driving ? s.phase === "air" && s.vy === 0 : ["run", "pounce", "slip", "brake"].includes(s.phase);
  // Only one that has not driven yet sets off.
  if (under >= 0 && lands && (under === driving || under > (s.vacuum?.at ?? -1))) {
    s.vacuum = { at: under, x: now[under]!.x };
    s.vx = VACUUM_SPEED;
    enter(s, s.phase === "slip" ? "duck" : "ride");
  }
  return s;
}

function advance(state: SimState, moves: Move[], level: Level, driving: Vacuum | null): SimState {
  const s = {
    ...state,
    tick: state.tick + 1,
    phaseTicks: state.phaseTicks + 1,
    // The cat only catches its breath on the ground, so leaping does not bring the next sprint closer.
    pounceRest: Math.max(0, state.pounceRest - (state.phase === "air" ? 0 : 1)),
  };
  act(s, moves, level);
  s.edgeGrace = Math.max(0, s.edgeGrace - 1);
  if (s.phase === "scramble") scramble(s, level);
  else if (s.phase === "wall" || s.phase === "cling") hold(s, level);
  else if (s.phase === "ride" || s.phase === "duck") ride(s, level, driving);
  else travel(s, level, driving);
  if (s.vx >= 0) s.facing = 1;
  s.dot = advanceDot(s.dot, s.x + CAT_WIDTH / 2, s.y + height(s.phase) / 2, s.vx, level);
  if (s.x >= level.length) enter(s, "finished");
  return s;
}

function act(s: SimState, moves: Move[], level: Level): void {
  if (s.buffered) {
    const { move, ticks } = s.buffered;
    if (ticks >= BUFFER || tryMove(s, move, level)) s.buffered = null;
    else s.buffered = { move, ticks: ticks + 1 };
  }
  for (const move of moves) s.buffered = tryMove(s, move, level) ? null : { move, ticks: 0 };
}

/** Starts `move` and returns true, or returns false if it is blocked right now. */
function tryMove(s: SimState, move: Move, level: Level): boolean {
  const onWall = s.phase === "wall" || s.phase === "cling";
  const inAir = s.phase === "air";
  const standing = !overlapsSolid(s.x, s.y, CAT_HEIGHT, level.solids);
  const onGround = s.phase === "run" || s.phase === "brake" || (s.phase === "slip" && standing);
  const riding = s.phase === "ride" || (s.phase === "duck" && standing);
  const pouncing = s.phase === "pounce" && supported(s.x, s.y, level.solids);
  if (!onWall && !inAir && !onGround && !riding && !(pouncing && move === "leap")) return false;

  switch (move) {
    case "leap":
      if (inAir && s.edgeGrace === 0) return false;
      if (s.phase === "wall" && s.kicked) return false;
      s.vy = LEAP_SPEED;
      if (!inAir) s.vx = Math.max(s.vx, LEAP_PUSH);
      s.edgeGrace = 0;
      if (onWall) {
        s.vx = -KICK_BACK_SPEED;
        s.facing = -1;
        s.kicked = true;
      }
      enter(s, "air");
      return true;
    case "slip":
      if (s.phase === "slip") return false;
      if (riding) {
        enter(s, "duck");
        return true;
      }
      if (onGround) {
        enter(s, "slip");
        return true;
      }
      s.vy = -DROP_SPEED;
      s.edgeGrace = 0;
      enter(s, "air");
      return true;
    case "pounce":
      if (!onGround || s.pounceRest > 0) return false;
      s.pounceRest = POUNCE + POUNCE_REST;
      enter(s, "pounce");
      return true;
    case "claw":
      if (s.phase === "wall" && touchingClingable(s, level)) enter(s, "cling");
      else if (onGround && s.phase !== "brake") enter(s, "brake");
      else return false;
      return true;
  }
}

function touchingClingable(s: SimState, level: Level): boolean {
  return level.solids.some((o) => o.clingable && overlapsSolid(s.x + REACH, s.y, CAT_HEIGHT, [o]));
}

function hold(s: SimState, level: Level): void {
  s.vx = 0;
  s.vy = 0;
  const longest = s.phase === "cling" ? CLING : touchingClingable(s, level) ? FABRIC_WALL : WALL;
  if (s.phaseTicks >= longest) enter(s, "twist");
}

/** Sits on a driving vacuum. It passes under things that the cat does not. */
function ride(s: SimState, level: Level, driving: Vacuum | null): void {
  const along = VACUUM_SPEED * DT;
  const off = driving ? driving.x + (driving.w - CAT_WIDTH) / 2 - s.x - along : 0;
  const shuffle = Math.max(-SHUFFLE_SPEED * DT, Math.min(SHUFFLE_SPEED * DT, off));
  const { to, hit } = sweepX(s.x, s.y, height(s.phase), along + shuffle, level.solids);
  s.x = to;
  if (hit) {
    s.vx = 0;
    enter(s, "twist");
  } else if (!driving || s.vacuum!.x >= driving.to) {
    enter(s, s.phase === "duck" ? "slip" : "run");
  } else if (s.phase === "duck" && s.phaseTicks >= SLIP && !overlapsSolid(s.x, s.y, CAT_HEIGHT, level.solids) && !gapAhead(s, level)) {
    enter(s, "ride");
  }
}

function travel(s: SimState, level: Level, driving: Vacuum | null): void {
  const { solids } = level;
  const grounded = supported(s.x, s.y, solids) && s.vy <= 0;
  const room = !overlapsSolid(s.x, s.y, CAT_HEIGHT, solids);
  if (grounded) s.kicked = false;

  switch (s.phase) {
    case "air":
      if (grounded) {
        enter(s, "run");
        s.vx -= Math.max(0, s.vx - RUN_SPEED) * (1 - LANDING_KEEPS);
      }
      break;
    case "run":
    case "brake":
      if (!grounded) leaveEdge(s); else if (s.phase === "brake" && s.phaseTicks >= BRAKE) enter(s, "run");
      break;
    case "slip":
      if (room && !grounded) leaveEdge(s);
      else if (room && s.phaseTicks >= SLIP && !gapAhead(s, level)) enter(s, "run");
      break;
    case "pounce":
      if (!grounded) leaveEdge(s);
      else if (s.phaseTicks >= POUNCE) enter(s, "run");
      break;
    case "twist":
      if (grounded) enter(s, "stumble");
      break;
    case "stumble":
      if (s.phaseTicks >= STUMBLE) recover(s, level);
      if ((s.phase as Phase) === "scramble") return;
      break;
    case "squeeze":
      if (room && !blockedAhead(s, level)) enter(s, "run");
      break;
  }

  s.vx = nextSpeed(s);
  if (grounded) s.vy = 0;
  else s.vy = Math.max(-MAX_FALL, s.vy - GRAVITY * DT);

  const across = sweepX(s.x, s.y, height(s.phase), s.vx * DT, solids);
  s.x = across.to;
  if (across.hit) hitSide(s, across.hit, grounded, room, level);
  if (s.phase === "wall" || (s.phase as Phase) === "scramble" || (across.hit && s.phase === "twist")) return;

  const below = driving ? [...solids, driving] : solids;
  const down = sweepY(s.x, s.y, height(s.phase), s.vy * DT, below);
  s.y = down.to;
  if (down.hit) s.vy = 0;
}

/** Starts a fall in which a leap still counts for a moment. */
function leaveEdge(s: SimState): void {
  enter(s, "air");
  s.edgeGrace = EDGE_GRACE;
}

function hitSide(s: SimState, solid: Solid, grounded: boolean, room: boolean, level: Level): void {
  const impact = s.vx;
  s.vx = 0;
  if (s.phase === "squeeze" && room) enter(s, "scramble");
  if (s.phase === "twist" || s.phase === "stumble" || s.phase === "squeeze" || s.phase === "scramble") return;
  if (impact > 0 && "to" in solid && !overlapsSolid(s.x + REACH, solid.y + solid.h, CAT_HEIGHT, level.solids)) {
    // A vacuum is low enough to step onto, also out of a leap.
    s.x += REACH;
    s.y = solid.y + solid.h;
    s.vx = impact;
    s.vy = 0;
    if (s.phase === "air") enter(s, "run");
    return;
  }
  if (grounded) {
    enter(s, room ? "stumble" : "squeeze");
    return;
  }
  const top = solid.y + solid.h;
  if (impact > 0 && top - s.y <= LEDGE_HELP && !overlapsSolid(s.x + REACH, top, CAT_HEIGHT, level.solids)) {
    s.x += REACH;
    s.y = top;
    s.vx = impact;
    s.vy = 0;
    enter(s, "run");
  } else if (impact > IMPACT_SPEED) {
    s.vy = 0;
    s.wallHits = s.x === s.wallX ? s.wallHits + 1 : 1;
    s.wallX = s.x;
    enter(s, s.wallHits > WALL_TRIES ? "twist" : "wall");
  }
}

function nextSpeed(s: SimState): number {
  switch (s.phase) {
    case "pounce": return towards(s.vx, POUNCE_SPEED, POUNCE_ACCEL * DT);
    case "air": return s.kicked ? towards(s.vx, RUN_SPEED, KICK_RECOVERY * DT) : s.vx;
    case "twist": return 0;
    case "slip": return towards(s.vx, SLIP_SPEED, (s.vx > RUN_SPEED ? GROUND_ACCEL : SLIP_DRAG) * DT);
    case "brake": return towards(s.vx, BRAKE_SPEED, BRAKE_DRAG * DT);
    case "stumble": return towards(s.vx, STUMBLE_SPEED, GROUND_ACCEL * DT);
    case "squeeze": return SQUEEZE_SPEED;
    default: return towards(s.vx, RUN_SPEED, GROUND_ACCEL * DT);
  }
}

/** A gap close enough that standing up now would mean bumping into it. */
function gapAhead(s: SimState, level: Level): boolean {
  return overlapsSolid(s.x + CAT_WIDTH, s.y, CAT_HEIGHT, level.solids)
    && !overlapsSolid(s.x + CAT_WIDTH, s.y, FLAT_HEIGHT, level.solids);
}

function blockedAhead(s: SimState, level: Level): boolean {
  return overlapsSolid(s.x + REACH, s.y, CAT_HEIGHT, level.solids);
}

/** After a stumble: run on, squeeze under what is ahead, or climb it. */
function recover(s: SimState, level: Level): void {
  if (!blockedAhead(s, level)) enter(s, "run");
  else if (!overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, level.solids)) enter(s, "squeeze");
  else enter(s, "scramble");
}

/** Climbs until there is room ahead, then steps onto the ledge. */
function scramble(s: SimState, level: Level): void {
  s.vx = 0;
  s.vy = CLIMB_SPEED;
  const up = sweepY(s.x, s.y, CAT_HEIGHT, s.vy * DT, level.solids);
  const top = ledgeTop(s, level);
  s.y = top !== undefined && top <= up.to ? top : up.to;
  if (overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, level.solids)) return;
  s.vy = 0;
  s.vx = CLIMB_OUT_SPEED;
  enter(s, blockedAhead(s, level) ? "squeeze" : "run");
  s.x = sweepX(s.x, s.y, height(s.phase), REACH, level.solids).to;
}

/** The top of the solid the cat is climbing, so that it stops exactly level with it. */
function ledgeTop(s: SimState, level: Level): number | undefined {
  const tops = level.solids
    .filter((o) => overlapsSolid(s.x + REACH, s.y, FLAT_HEIGHT, [o]))
    .map((o) => o.y + o.h);
  return tops.length ? Math.max(...tops) : undefined;
}
