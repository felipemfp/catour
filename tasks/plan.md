# Implementation Plan: Catour MVP

## Overview

Build the game described in [docs/ideas/catour.md](../docs/ideas/catour.md): a cat chases a laser dot through one handcrafted apartment, with swipes on phones, WASD on PC, and a top-5 leaderboard. The full tasks are in [todo.md](todo.md).

The plan answers the riskiest question first: **is the movement fun with plain boxes?** There are three gates where Felipe or friends play and decide. If a gate fails, stop and rethink; do not start the next phase.

**Outcome to measure:** friends restart without being asked. The finish screen shows how many runs were played in the session, so this can be seen on any phone after a playtest.

## Architecture Decisions

- **One Cloudflare Worker serves everything.** It serves the static game and answers `/api/*`, with `runWorkerFirst: ["/api/*"]`. One deploy, no cross-origin setup.
- **Cloudflare's `cf` CLI and Vite plugin, not Wrangler.** `cloudflare.config.ts` describes the Worker, and `npm run dev` runs the game and the API together. The live address is `catour.felipemfp.dev`.
- **Every pull request gets its own preview address.** Cloudflare builds each branch and posts the link on the pull request. Previews must never use the live leaderboard: `databases.ts` gives them a separate database, and also gives it to any branch build that is not marked as a preview.
- **Plain TypeScript and Canvas 2D, no game engine.** The game needs custom movement and a custom rig, and little else that an engine provides.
- **The simulation is pure and runs at a fixed 120 steps per second.** It never reads the clock, the DOM or random numbers. The same moves give the same run on a 60 Hz phone and a 144 Hz monitor, and tests can replay a run without a browser.
- **The simulation knows nothing about the cat's looks.** The renderer reads the state and draws a box, then later the cat. Art can change without changing how the game plays.
- **All four moves are single events, not held keys.** A swipe cannot be held, so holding a key does nothing extra. Both devices play the same game.
- **Every level can be finished with no input at all.** Obstacles cost speed, then the cat scrambles over or squeezes through. There are no pits. A test enforces this, because "no death" fails if a player can get stuck.
- **The dot is caught by touching it, not by speed alone.** Some of its route leaves the fastest line. Otherwise the fastest run would also catch every dot, and the bonus would add no decision.
- **The server calculates the score.** The browser sends time and catches. The server rejects impossible values, computes the score with the shared function, and decides whether the run qualifies.

## Tools

Checked on 2026-12-27 by installing these together and running the leaderboard SQL below against a local D1.

| Package | Version |
|---|---|
| vite | 8.4.6 |
| typescript | 7.1.2 |
| vitest | 5.1.2 |
| cf | 1.4.0 |
| @cloudflare/vite-plugin | 2.2.3 |
| @cloudflare/vitest-plugin | 1.13.2 |
| happy-dom | 21.0.4 |

Node must be 22.19 or newer. Do not use `@cloudflare/vitest-pool-workers`: it is the old name of the Vitest plugin and is no longer updated.

The Worker needs the `nodejs_compat` flag in `compatibilityFlags`; without it, Vitest 5 prints a warning in the Worker tests. Those tests read `cloudflare.config.ts` through `cloudflareTest({ config: true })`.

## Contracts

Later tasks rely on these. Change them here first.

### Simulation (`src/game/types.ts`)

World units are metres. `x` grows to the right, `y` grows upwards, and the floor is `y = 0`. Rectangles use their bottom-left corner. The standing cat is a box 0.5 wide and 0.3 high.

```ts
export type Move = "leap" | "slip" | "pounce" | "claw";
export type Phase =
  | "run" | "air" | "slip" | "pounce" | "brake" | "cling"
  | "wall" | "twist" | "stumble" | "scramble" | "squeeze" | "ride" | "duck" | "finished";

export interface Solid { x: number; y: number; w: number; h: number; clingable?: boolean }
export interface Point { x: number; y: number }
export interface Vacuum extends Solid { to: number }  // carries the cat until its left side is at `to`

export interface Level {
  id: string;
  length: number;        // the run finishes at x >= length
  solids: Solid[];
  dotRoute: Point[];     // sorted by x, covers 0..length
  vacuums?: Vacuum[];    // sorted by x, never two on the same stretch
}

export interface SimState {
  tick: number;          // steps since the start; 120 per second
  x: number; y: number; vx: number; vy: number;
  phase: Phase;
  phaseTicks: number;    // steps spent in the current phase
  facing: 1 | -1;        // -1 only during a wall-kick
  buffered: { move: Move; ticks: number } | null;  // a blocked move, waiting
  pounceRest: number;    // steps on the ground until the cat may pounce again
  wallX: number;         // the last wall the cat hit in the air
  wallHits: number;      // hits in a row on that wall
  edgeGrace: number;     // steps left in which a leap counts after an edge
  kicked: boolean;       // has kicked off a wall and not landed or clung since
  dot: { lead: number; catches: number };  // how far ahead the dot is, and catches so far
  vacuum: { at: number; x: number } | null;  // the last vacuum set off: which one, and where it is
}

export const TICKS_PER_SECOND = 120;
export function step(state: SimState, moves: Move[], level: Level): SimState;
```

Finish time is `timeMs = Math.round(tick * 1000 / 120)`.

The page works out how many steps to run from the total running time, not by adding up small remainders, which drift: `targetTick = Math.floor(elapsedMs * 120 / 1000 + 1e-6)`. `elapsedMs` leaves out time spent paused or in a hidden tab.

### Move rules

| Move | On the ground | In the air |
|---|---|---|
| Leap | Jump, keeping the running speed: a run-up with Pounce makes it longer. Also allowed during a Pounce | Kick off a wall during the `wall` phase, once until the cat lands or clings; otherwise blocked |
| Slip | Slide under low gaps | Drop faster |
| Pounce | Sprint for 300 ms, speeding up to 11 metres per second. Only Leap can interrupt it, and the next Pounce is blocked for another 750 ms on the ground; time in the air does not count | Blocked |
| Claw | Brake briefly | Cling to a `clingable` surface for up to 1 second; Leap kicks off and Slip lets go |

A **blocked** move waits in `buffered` for up to 12 steps (100 ms). It runs as soon as it is allowed, or is dropped. A newer blocked move replaces it.

A Leap still counts up to 83 ms after leaving an edge.

**Speed is gained on the ground, never in the air.** A leap keeps the speed it started with, and each landing keeps half of whatever is above running speed. The one exception is a wall kick, which recovers to running speed. A leap from a standstill pushes off at 3 metres per second, so that a cat at a wall is never stuck. After three hits in a row on the same wall, the cat drops and climbs it by itself, whatever is pressed.

Running speed starts at 6 metres per second. Task 9 and Gate 1 tune it.

### Robot vacuums

A vacuum waits until the cat lands on it or steps onto it, then drives at 9 metres per second and stops at its end. The cat sits on it (`ride`), and Leap and Slip (`duck`) work from there; Pounce and Claw do nothing. A leap comes down on it again. Hitting something knocks the cat off (`twist`) while the vacuum drives on; the cat then runs along the floor. A driving vacuum only catches a cat from above. Each one drives once a run.

### Hitting things

| What happens | Result |
|---|---|
| Hits a wall while on the ground | `stumble`, then `scramble` over it |
| Hits a wall in the air | `wall` for up to 18 steps (150 ms), or 72 steps (600 ms) if it is `clingable`: the cat holds still, and Leap kicks off, Slip drops down, or Claw clings if the wall is `clingable` |
| Misses a ledge by up to 0.15 metres | The cat makes it and keeps running |
| The `wall` phase or a cling runs out with no move made | **Bad landing:** `twist` until it lands, then `stumble`, then `scramble` if the wall still blocks the way |
| Runs into a gap that is too low | `stumble`, then `squeeze` through slowly |

A wall-kick sends the cat up and backwards. It then turns forward again in the air, so it can land on something higher. Taller walls need a cling in between, which is what Claw is for.

When building a level, leave at least 0.5 metres of open floor after a low gap, so the cat has room to stand up. Make low gaps too tall to climb over, or leaping blindly beats slipping.

### Dot rules

- Distances are measured from the centre of the cat's box. The dot sits on `dotRoute` at `x = catCentreX + lead`.
- The dot never goes inside anything. Where its route runs through a solid or a waiting vacuum, it takes the nearest free height: 0.15 metres above something, or 0.1 metres below it.
- A run starts with a lead of 12 metres.
- At 5.4 metres per second or faster, the lead shrinks by 2 metres per second. Below that, it grows by 4 metres per second, up to 12.
- **Catch:** the dot is within 0.6 metres of the cat's centre. The catch count rises by one and the lead returns to 12.
- **Miss:** the lead reaches 0 without a catch. The dot escapes and the lead returns to 12, so a miss costs about 6 seconds of chasing.
- Once the dot would be past the end of the level, it disappears and cannot be caught.

Felipe settled these numbers at Gate 3.

At running speed the dot comes within reach about every 5.7 seconds, or every 40 to 50 metres. The high routes of `apartment-1` sit where that usually happens. Moving them can make every catch free, so check the balance tests after any change to the layout.

`tests/player.ts` is a rule-based player that looks ahead, with optional timing errors. The level's tests use it instead of recorded key presses, so they survive changes to the layout.

### Score (`src/shared/score.ts`)

```ts
export const CATCH_BONUS = 200; // worth 2 seconds
export function score(timeMs: number, catches: number): number {
  return Math.max(0, Math.floor((120_000 - timeMs) / 10)) + catches * CATCH_BONUS;
}
```

One second is worth 100 points. Time stops counting after 120 seconds, so the no-input run of every level must finish sooner than that.

### Leaderboard API

`LevelRules` in `src/shared/levels.ts` lists each level's `id`, `minTimeMs` and `maxCatches`. Both the game and the server use it.

| Request | Response |
|---|---|
| `GET /api/levels/:levelId/scores` | `200 { scores: Entry[] }`, best first, at most 5 |
| `POST /api/levels/:levelId/scores` with `{ runId, initials, timeMs, catches }` | `200 { qualified: boolean, scores: Entry[] }` |

`Entry` is `{ initials, score, timeMs, catches }`. Errors return `{ error: string }`: `404` for an unknown level, `400` for invalid input.

Valid input means: `runId` is a UUID, `initials` match `^[A-Z]{3}$`, `timeMs` is a whole number from `minTimeMs` to 600000, and `catches` is a whole number from 0 to `maxCatches`.

The game creates `runId` once per run, so retrying after a lost connection cannot add the same run twice.

The game cannot be restarted until the list has loaded and any top-5 run is saved or skipped; otherwise a quick restart would lose the run. Loading gives up after 3 seconds, saving after 8.

### Leaderboard storage

```sql
CREATE TABLE scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level_id TEXT NOT NULL,
  run_id TEXT NOT NULL UNIQUE,
  initials TEXT NOT NULL,
  score INTEGER NOT NULL,
  time_ms INTEGER NOT NULL,
  catches INTEGER NOT NULL
);
CREATE INDEX scores_rank ON scores (level_id, score DESC, id ASC);
```

A submission runs three statements in one D1 `batch()`, which is a single transaction:

```sql
INSERT OR IGNORE INTO scores (level_id, run_id, initials, score, time_ms, catches) VALUES (?, ?, ?, ?, ?, ?);

DELETE FROM scores WHERE level_id = ?1 AND id NOT IN (
  SELECT id FROM scores WHERE level_id = ?1 ORDER BY score DESC, id ASC LIMIT 5);

SELECT run_id, initials, score, time_ms, catches FROM scores WHERE level_id = ? ORDER BY score DESC, id ASC;
```

The run qualified if its `run_id` is in the final result. The lower `id` wins a tie, so the earlier score stays. This was tested for ties, retries, separate levels and 20 simultaneous submissions.

## Test Lanes

- **`npm test`**: everything in `tests/` except `tests/worker/`, in plain Node. Runs in the pre-commit hook and must take under 2 seconds.
- **`npm run test:worker`**: API tests against a local D1. Runs in CI together with everything else.
- **`npm run check`**: type check, both test lanes and the build. This is what CI runs.

Write each task's tests before its code.

## Task List

Checkboxes live in [todo.md](todo.md), so progress is tracked in one place.

### Phase 1: Movement

- Task 1: Show a canvas that fills the screen
- Task 2: Make the box run on a fixed-step simulation
- Task 3: Run the checks automatically
- Task 4: Put the page online
- Task 5: Hit obstacles without dying
- Task 6: Leap and slip with W and S
- Task 7: Pounce, claw and wall-kick with D and A
- Task 8: Swipe in landscape on phones
- Task 9: Play a full gray-box run

**Gate 1: Is it fun as plain boxes?**

### Phase 2: The cat

- Task 10: Draw a cat that runs
- Task 11: Pose the cat for every phase
- Task 12: Put the cat in the game

**Gate 2: Does it look like a cat?**

### Phase 3: The apartment

- Task 13: Score a run
- Task 14: Chase and catch the laser dot
- Task 15: Lay out the apartment level
- Task 16: Make the dot a real choice
- Task 17: Make it look like 3 a.m.

**Gate 3: Does the chase work?**

### Phase 4: The leaderboard

- Task 18: Answer API requests
- Task 19: Store only the top 5
- Task 20: Show the top 5 at the finish
- Task 21: Enter three initials
- Task 22: Put the leaderboard online

**Checkpoint: Leaderboard**

### Phase 5: Sound and polish

- Task 23: Add sound
- Task 24: Keep it smooth on phones

**Checkpoint: MVP complete**

### Phase 6: Ready to share
- [x] Task 25: Font, menus, training, arrow keys and link preview

Decisions:
- The training runs the same simulation. `Coach` only stops the clock and filters moves, so the training cannot behave differently from the game.
- It teaches "claw, then leap" at anything purple. Leaping twice is as fast, but gets over the curtain only from 1.4 to 2.1 metres away; holding on first works from 0.2 to 3.5 metres.
- Something purple holds the cat for 0.6 seconds instead of 0.15. Testing showed that nobody could press Claw in time by reacting to the touch. Quick players gain nothing, and scores stay comparable.
- The menu is a modal `<dialog>`, which gives focus handling, Escape and the Android back gesture for free.
- Pictures are drawn at build time, so no image files are kept in the repository.

## What Can Run in Parallel

- Tasks 1-9 run in order. They share the simulation files.
- After Task 13, **Tasks 18-19 can run alongside Tasks 14-17**: they need only the score function and the level rules. Starting them before Gate 3 risks wasted work if the game changes.
- After Gate 3, Task 23 can run alongside Tasks 18-19.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Movement is not fun | High | Gate 1 comes before any art, level polish or backend |
| The code-drawn cat looks stiff or unlike a cat | High | Gate 2 tests the cat on people before the apartment is built |
| One route is both fastest and catches every dot | High | The dot leaves the fast line; Task 16 tests it and Gate 3 plays it |
| Swipes feel late | High | Moves trigger while the finger is still moving; tested on real phones from Task 8 |
| A swipe near the screen edge triggers the phone's back or home gesture | Medium | A web page cannot block these. Swipes work anywhere on the screen, so none has to start at an edge, and leaving the page pauses the run |
| The game plays differently at different frame rates | High | Fixed-step simulation, tested at 30, 60 and 144 frames per second |
| A player gets stuck, since there is no death | Medium | Every level must finish with no input |
| Two players take fifth place at the same moment | Medium | One transaction decides; the loser sees the updated top 5 |
| iPhones cannot lock the screen to landscape | Medium | Portrait pauses the game and shows a "rotate your phone" screen |
| Someone fakes a score or floods the public API | Low | Impossible values are rejected and only 5 rows exist per level. A believable fake still gets in, and Felipe can delete it by hand |

## Open Questions

None. Gate 3 settled the last one: a catch is worth 200 points, or 2 seconds.
