# Catour MVP: Tasks

Read [plan.md](plan.md) first. It holds the contracts these tasks refer to: types, move rules, collisions, dot rules, score, API and SQL.

Every task ends with a working game, passing checks and its own pull request.

## Phase 1: Movement

### Task 1: Show a canvas that fills the screen

**Description:** Create the TypeScript and Vite project. The page draws a floor line and a cat-sized box on a full-window canvas.

**Acceptance criteria:**
- [x] `npm ci && npm run dev` serves the page with no console errors
- [x] The canvas fills the window, stays sharp on high-density screens and follows a resize
- [x] `npm run build` type-checks and creates `dist/`

**Verification:**
- [x] `npm run build` passes
- [x] Resize the browser window and check that the box keeps its proportions

**Dependencies:** None

**Files likely touched:**
- `package.json`
- `tsconfig.json`
- `index.html`
- `src/main.ts`
- `.gitignore`

**Estimated scope:** Medium

### Task 2: Make the box run on a fixed-step simulation

**Description:** Add the simulation types from the plan and a `step` function that accelerates the box to running speed. The page advances it in fixed steps and the camera follows. Leave `dot` out until Task 14.

**Acceptance criteria:**
- [x] The same number of simulated seconds gives an identical state at 30, 60 and 144 frames per second
- [x] After the browser tab was hidden, the run resumes without a jump
- [x] `src/game/` imports nothing from the browser

**Verification:**
- [x] `npm test` passes, with the frame-rate test written first
- [x] Watch the box run past background markers

**Dependencies:** Task 1

**Files likely touched:**
- `src/game/types.ts`
- `src/game/sim.ts`
- `src/main.ts`
- `tests/sim.test.ts`
- `package.json`

**Estimated scope:** Medium

### Task 3: Run the checks automatically

**Description:** Add a pre-commit hook that runs `npm test`, and a GitHub Actions workflow that runs `npm run check` on every pull request.

**Acceptance criteria:**
- [x] A commit with a failing test is refused
- [x] The workflow runs on a pull request and goes red when a type error is pushed
- [x] `npm test` finishes in under 2 seconds

**Verification:**
- [x] Break a test on purpose, try to commit, then restore it
- [x] Open the workflow run for this task's own pull request

**Dependencies:** Task 2

**Files likely touched:**
- `.githooks/pre-commit`
- `.github/workflows/ci.yml`
- `package.json`

**Estimated scope:** Small

### Task 4: Put the page online

**Description:** Deploy the static page as a Cloudflare Worker with static assets, at `catour.felipemfp.dev`. **Felipe confirms the Cloudflare account and the first deploy.**

**Acceptance criteria:**
- [x] `npm run deploy` builds and publishes
- [ ] The public address shows the running box on a real phone
- [x] The README gives the address and the deploy command

**Verification:**
- [ ] Open the address on a phone over mobile data

**Dependencies:** Task 2

**Files likely touched:**
- `cloudflare.config.ts`
- `package.json`
- `README.md`

**Estimated scope:** Small

### Task 5: Hit obstacles without dying

**Description:** Add solid rectangles and the ground rules from "Hitting things" in the plan: stumble, scramble and squeeze. The air rules come in Tasks 6 and 7.

**Acceptance criteria:**
- [x] With no input, the box finishes a test level that has a low block, a tall block and a low gap
- [x] Each of the three costs time compared with an empty level
- [x] The box never ends a step inside a solid, including at top speed

**Verification:**
- [x] `npm test` passes, with the no-input test written first
- [x] Watch the no-input run in the browser

**Dependencies:** Task 2

**Files likely touched:**
- `src/game/sim.ts`
- `src/game/collide.ts`
- `src/main.ts`
- `tests/collide.test.ts`

**Estimated scope:** Medium

### Task 6: Leap and slip with W and S

**Description:** Read the keyboard and pass moves to the simulation. Leap jumps; Slip slides on the ground and drops faster in the air. Add the bad landing: hitting a wall in the air leads to `wall`, `twist` and `stumble`.

**Acceptance criteria:**
- [x] Leaping the low block and slipping under the gap are both faster than using no input, and a leap into a tall block goes through `wall`, `twist`, `stumble` and `scramble` in that order
- [x] Holding a key triggers one move, not many
- [x] A blocked move runs if it is allowed within 100 ms and is dropped at 150 ms

**Verification:**
- [x] `npm test` passes, with the early-press test written first
- [x] Play the test level with W and S

**Dependencies:** Task 5

**Files likely touched:**
- `src/game/sim.ts`
- `src/input/keyboard.ts`
- `src/main.ts`
- `tests/moves.test.ts`

**Estimated scope:** Medium

### Task 7: Pounce, claw and wall-kick with D and A

**Description:** Add the two cat-specific moves and the wall-kick, following the move rules in the plan.

**Acceptance criteria:**
- [x] Pounce covers a set distance faster than running, and other moves are blocked until it ends
- [x] Claw brakes on the ground and clings to a `clingable` surface for at most 1 second
- [x] Leap during the `wall` phase reaches a ledge that a normal leap cannot, and Leap after that phase does not kick

**Verification:**
- [x] `npm test` passes, with one test per rule written first
- [x] Play all four moves in the browser

**Dependencies:** Task 6

**Files likely touched:**
- `src/game/sim.ts`
- `src/input/keyboard.ts`
- `tests/moves.test.ts`

**Estimated scope:** Medium

### Task 8: Swipe in landscape on phones

**Description:** Turn swipes into the same four moves. In portrait, pause the game and show a "rotate your phone" screen.

**Acceptance criteria:**
- [x] A move triggers once the finger has travelled 24 CSS pixels, before it lifts, and only once per swipe
- [ ] On a real iPhone and a real Android phone, swipes that start at least 30 pixels from the screen edges never scroll, zoom, refresh or leave the page
- [x] Portrait or leaving the page pauses the run, and returning resumes it from the same state

**Verification:**
- [x] `npm test` passes, with recorded pointer paths written first
- [ ] Play the test level on both phones

**Dependencies:** Task 4, Task 7

**Files likely touched:**
- `src/input/swipe.ts`
- `src/main.ts`
- `index.html`
- `tests/swipe.test.ts`

**Estimated scope:** Medium

### Task 9: Play a full gray-box run

**Description:** Build a level of about 30 seconds from plain rectangles that uses every move. Show a timer, the finish time and how many runs were played this session. R or an on-screen button restarts at any time; a tap elsewhere restarts only on the finish screen.

**Acceptance criteria:**
- [x] A scripted run using all four moves finishes at least 20% faster than a run with no input
- [x] Restarting takes under 100 ms without reloading the page and adds one to the run count, and a short swipe during a run never restarts
- [ ] The level is playable from start to finish on a phone and a PC

**Verification:**
- [x] `npm test` passes, with the scripted run and the no-input run
- [ ] Finish the level on both devices from the public address

**Dependencies:** Task 8

**Files likely touched:**
- `src/levels/graybox.ts`
- `src/main.ts`
- `src/ui/hud.ts`
- `tests/graybox.test.ts`

**Estimated scope:** Medium

### Gate 1: Is it fun as plain boxes?

- [x] `npm run check` passes and the public address has the latest version
- [x] Felipe approved the gray box on 2026-12-27, and asked for a full-screen prompt on phones
- [ ] Swipes feel immediate to Felipe
- [ ] **If not, stop.** Rework movement or rethink the idea; do not start the cat

## Phase 2: The cat

### Task 10: Draw a cat that runs

**Description:** Build the skeleton (flexible spine, four legs, head and tail) and draw it as a filled black silhouette in a run cycle. Opening the page with `?view=cat` shows the cat alone with a speed control.

**Acceptance criteria:**
- [x] `?view=cat` shows a looping run with no visible jump where it repeats
- [x] Leg bones keep their length in every frame of the cycle
- [x] Feet on the ground do not slide more than 2 cm at running speed

**Verification:**
- [x] `npm test` passes for bone length and foot sliding
- [x] Check a strip of 8 frames from the cycle side by side

**Dependencies:** Task 9

**Files likely touched:**
- `src/cat/rig.ts`
- `src/cat/draw.ts`
- `src/cat/viewer.ts`
- `src/main.ts`
- `tests/rig.test.ts`

**Estimated scope:** Medium

### Task 11: Pose the cat for every phase

**Description:** Add poses for each `Phase` in the plan, including the mid-air twist and the stumble, with smooth blends between them. The tail follows with simple physics.

**Acceptance criteria:**
- [x] Every `Phase` value has a pose, enforced by the type checker
- [x] No joint moves more than 15 cm relative to the body in one 60 Hz frame during any phase change. Sprinting is allowed 24 cm, because a planted foot alone covers 18 cm per frame at that speed
- [x] `?view=cat` can play every phase and every change between them

**Verification:**
- [x] `npm test` passes for all phase pairs
- [x] Check a strip of frames for leap, landing, twist and stumble

**Dependencies:** Task 10

**Files likely touched:**
- `src/cat/poses.ts`
- `src/cat/rig.ts`
- `src/cat/tail.ts`
- `src/cat/viewer.ts`
- `tests/poses.test.ts`

**Estimated scope:** Medium

### Task 12: Put the cat in the game

**Description:** Replace the box with the cat, driven only by the simulation state.

**Acceptance criteria:**
- [x] The gray-box level plays with the cat in all phases
- [x] The Task 9 scripted run still gives exactly the same finish time
- [x] Adding `?box` to the address shows the collision box over the cat

**Verification:**
- [x] `npm test` passes with the Task 9 times unchanged
- [ ] Play the gray-box level on a phone

**Dependencies:** Task 11

**Files likely touched:**
- `src/render/scene.ts`
- `src/main.ts`

**Estimated scope:** Small

### Gate 2: Does it look like a cat?

- [ ] `npm run check` passes and the public address has the latest version
- [x] Three friends watch run, leap and landing in `?view=cat`, and all say "cat" without being told
- [ ] **If not, stop.** Rework the rig before building the apartment

## Phase 3: The apartment

### Task 13: Score a run

**Description:** Add the shared score function and level rules from the plan. The finish screen shows the time, the catches (zero until Task 14) and the score. Rules for `graybox` and `apartment-1` start with provisional limits.

**Acceptance criteria:**
- [x] The score matches worked examples: 60 seconds with 3 catches is 6600, and 130 seconds with 1 catch is 200
- [x] The finish screen shows time, catches, score and run count, and fits a phone in landscape

**Verification:**
- [x] `npm test` passes, with the worked examples written first
- [x] Finish a run and check the score by hand

**Dependencies:** Task 12

**Files likely touched:**
- `src/shared/score.ts`
- `src/shared/levels.ts`
- `src/ui/finish.ts`
- `src/main.ts`
- `tests/score.test.ts`

**Estimated scope:** Medium

### Task 14: Chase and catch the laser dot

**Description:** Add the dot to the simulation, following the dot rules in the plan, and draw it as a red glow. A catch plays a short flash and adds the bonus.

**Acceptance criteria:**
- [x] The lead follows the plan's rates at top speed and after a stumble, and never exceeds 12 metres
- [x] Passing more than 0.6 metres above or below the dot is a miss, and the lead returns to 12 metres
- [x] One touch counts as one catch, and no catch is possible once the dot is past the end

**Verification:**
- [x] `npm test` passes, with one test per dot rule written first
- [x] Catch and miss a dot in the browser

**Dependencies:** Task 13

**Files likely touched:**
- `src/game/types.ts`
- `src/game/dot.ts`
- `src/game/sim.ts`
- `src/render/scene.ts`
- `tests/dot.test.ts`

**Estimated scope:** Medium

### Task 15: Lay out the apartment level

**Description:** Build the `apartment-1` course from plain rectangles: sofa, shelves, curtains and kitchen counter. It is roughly 360 to 540 metres long at the starting speed. Use a flat dot route for now.

**Acceptance criteria:**
- [x] A scripted fast run takes 60 to 90 seconds
- [x] A run with no input finishes in under 120 seconds
- [x] The course has at least 3 places where a higher or lower path is possible but slower

**Verification:**
- [x] `npm test` passes with both scripted runs
- [ ] Play the level from start to finish

**Dependencies:** Task 14

**Files likely touched:**
- `src/levels/apartment.ts`
- `src/main.ts`
- `tests/apartment.test.ts`

**Estimated scope:** Medium

### Task 16: Make the dot a real choice

**Description:** Shape the dot's route through the apartment so that some of it leaves the fastest line, and script a run that goes for catches.

**Acceptance criteria:**
- [x] The scripted catch run gets at least 2 more catches than the fast run and takes longer
- [x] The scores of the two scripted runs are within 10% of each other

**Verification:**
- [x] `npm test` passes with both scripted runs
- [ ] Play once for speed and once for catches

**Dependencies:** Task 15

**Files likely touched:**
- `src/levels/apartment.ts`
- `tests/apartment.test.ts`

**Estimated scope:** Small

### Task 17: Make it look like 3 a.m.

**Description:** Draw the apartment as dark silhouettes against moonlit windows, with background layers that move at different speeds.

**Acceptance criteria:**
- [x] Every solid in the level is drawn as recognizable furniture that matches its collision box
- [x] The cat, the dot and the next obstacle stand out in every section of the level
- [x] The Task 15 scripted times are unchanged

**Verification:**
- [x] `npm test` passes
- [x] Check screenshots of each section at phone size, with `?box` on and off

**Dependencies:** Task 16

**Files likely touched:**
- `src/render/apartment.ts`
- `src/render/scene.ts`

**Estimated scope:** Medium

### Gate 3: Does the chase work?

- [ ] `npm run check` passes and the public address has the latest version
- [ ] At least two friends try to catch the dot without being told to
- [ ] Felipe plays for speed and then for catches, and neither always scores higher
- [x] Felipe settles `CATCH_BONUS`: it stays at 200
- [ ] **If not, stop.** Rework the dot before continuing

## Phase 4: The leaderboard

### Task 18: Answer API requests

**Description:** Add the Worker code that handles `/api/*`, plus the Worker test lane. An unknown level returns 404; a known level returns an empty list for now.

**Acceptance criteria:**
- [x] `GET` for a known level returns `200 { "scores": [] }`, and for an unknown level `404` with an `error`
- [x] The game still loads from the same address, and `/api/` paths never return the game's HTML
- [x] `npm run check` includes `npm run test:worker`

**Verification:**
- [x] `npm run test:worker` passes, with the API tests written first
- [x] Request both paths from the local dev server

**Dependencies:** Task 13

**Files likely touched:**
- `src/worker/index.ts`
- `cloudflare.config.ts`
- `vitest.worker.config.ts`
- `package.json`
- `tests/worker/scores.test.ts`

**Estimated scope:** Medium

### Task 19: Store only the top 5

**Description:** Add the database table and the submit request, using the SQL and validation rules in the plan.

**Acceptance criteria:**
- [x] A sixth run removes the lowest; a tie keeps the earlier run; repeating a `runId` changes nothing
- [x] 20 simultaneous submissions leave exactly the best 5, and levels do not affect each other
- [x] Every validation rule in the plan has a test that gets a `400`, and a score sent by the browser is ignored

**Verification:**
- [x] `npm run test:worker` passes, with these tests written first
- [x] Submit a run to the local dev server and read it back

**Dependencies:** Task 18

**Files likely touched:**
- `migrations/0001_scores.sql`
- `src/worker/index.ts`
- `cloudflare.config.ts`
- `vitest.worker.config.ts`
- `tests/worker/scores.test.ts`

**Estimated scope:** Medium

### Task 20: Show the top 5 at the finish

**Description:** The finish screen loads the level's top 5. A run that does not make it shows the points still needed.

**Acceptance criteria:**
- [x] The list shows rank, initials and score, and handles 0 to 5 entries
- [x] Points needed is the fifth score minus the player's score, plus 1, because a tie does not get in
- [x] With no connection, the finish screen still works, says the leaderboard is unavailable and allows a restart

**Verification:**
- [x] `npm test` passes for the points-needed and connection cases, written first
- [x] Finish a run with the network turned off

**Dependencies:** Task 17, Task 19

**Files likely touched:**
- `src/net/leaderboard.ts`
- `src/ui/finish.ts`
- `src/ui/results.ts`
- `tests/leaderboard.test.ts`

**Estimated scope:** Medium

### Task 21: Enter three initials

**Description:** When a run makes the top 5, ask for three initials and submit them. Letters are chosen on screen, so a phone keyboard never covers the game; a PC can also type them.

**Acceptance criteria:**
- [x] Initials can be entered with touch only and with keyboard only, and moves and restarts are off meanwhile
- [x] If another player takes the place first, the player sees the updated list and a clear message
- [x] A failed submission can be retried with the same `runId`, and appears only once

**Verification:**
- [x] `npm test` passes for the retry and lost-place cases, written first
- [ ] Submit a run from a phone and from a PC

**Dependencies:** Task 20

**Files likely touched:**
- `src/ui/initials.ts`
- `src/ui/finish.ts`
- `src/net/leaderboard.ts`
- `tests/initials.test.ts`

**Estimated scope:** Medium

### Task 22: Put the leaderboard online

**Description:** Create one D1 database for the live game and one for previews, run the migration on both and deploy. Set the final limits for `apartment-1` in the level rules. **Felipe confirms before the database is created and before the deploy.**

**Acceptance criteria:**
- [x] The scripted fast run and catch run from Tasks 15 and 16 are both within the final limits
- [ ] A run submitted from a phone appears on a PC
- [x] The README explains deploying, migrating and deleting a bad score

**Verification:**
- [x] `npm run check` passes
- [x] Submit a real run on the public address, then remove it with the README command

**Dependencies:** Task 21

**Files likely touched:**
- `cloudflare.config.ts`
- `databases.ts`
- `src/shared/levels.ts`
- `tests/apartment.test.ts`
- `README.md`

**Estimated scope:** Small

### Checkpoint: Leaderboard

- [x] `npm run check` passes
- [ ] Two people on different devices can see each other's runs
- [x] A run outside the top 5 is not stored

## Phase 5: Sound and polish

### Task 23: Add sound

**Description:** Generate short sounds in code for leaping, landing, stumbling, catching the dot and finishing. Add background music and a mute button for both.

**Acceptance criteria:**
- [x] Each of the five events plays its sound once
- [ ] Sound starts after the first tap or key press on a real iPhone and a real Android phone
- [x] Mute works at once and is remembered after a reload

**Verification:**
- [x] `npm test` passes for matching events to sounds, written first
- [ ] Play one run with sound on each phone

**Dependencies:** Task 17

**Files likely touched:**
- `src/audio/sfx.ts`
- `src/audio/synth.ts`
- `src/audio/music.ts`
- `src/ui/hud.ts`
- `src/main.ts`
- `tests/sfx.test.ts`

**Estimated scope:** Medium

### Task 24: Keep it smooth on phones

**Description:** Measure frame times over a full run on real phones and fix the slowest drawing code. Adding `?fps` to the address shows the numbers.

**Acceptance criteria:**
- [x] 95% of frames in a full apartment run take 17 ms or less (Felipe measured 95% or more on 2026-12-28; which phones was not noted)
- [ ] The page can be played within 3 seconds of opening on a phone over 4G
- [x] The scripted times are unchanged
- [x] The sky is painted once instead of in every frame: without a graphics card, a frame at 2880×1800 takes half as long in the apartment and on the rooftops (2026-12-30)
- [x] A machine that cannot draw so many pixels in time gets a less sharp picture within seconds; others stay at full sharpness (2026-12-30)
- [x] A player's MacBook Air that was slow in Chrome no longer stutters all the time: 95% of frames within 17.6 ms instead of 33.5 ms (2026-12-30)
- [x] `?fps` tells when and where each freeze of over 100 ms happened, and whether the game, the page or neither was busy
- [ ] The cause of the few freezes that are left on that Mac is known

**Verification:**
- [x] `npm run check` passes
- [x] Record the `?fps` result in the pull request

**Dependencies:** Task 22, Task 23

**Files likely touched:**
- `src/ui/hud.ts`
- `src/render/scene.ts`
- `src/render/apartment.ts`
- `src/main.ts`

**Estimated scope:** Medium

### Checkpoint: MVP complete

- [x] Every item under "In" in the one-pager works on the public address (checked in a browser on 2026-12-28)
- [x] Felipe confirms the final deploy
- [ ] Friends play it, and the run count on their finish screens shows restarts nobody asked for

## Phase 6: Ready to share

A friend who gets only the link understands the game, finishes the training and starts a real run without asking anything.

### Task 25: Get ready for other people

**Acceptance criteria:**
- [x] Chakra Petch is the font everywhere, served from our own address
- [x] A start menu and a pause menu work by touch, mouse and keyboard
- [x] The training teaches all four moves, the wall kick, climbing purple things and the dot, and is never scored
- [x] Arrows work like WASD
- [x] Shared links have a title, a text and a picture
- [x] The preview picture shows up in a real chat after the deploy (WhatsApp, 2026-12-28)

**Verification:**
- [x] `npm run check` passes
- [ ] A friend who has never played finishes the training and the apartment without help

**Files:** `src/ui/menu.ts`, `src/ui/lesson.ts`, `src/game/coach.ts`, `src/levels/training.ts`, `art/pictures.ts`, `index.html`

### Task 26: Real cat noises and an install button

**Acceptance criteria:**
- [x] Bumping into something plays a soft mew, and a missed jump a scream; both are real recordings that Felipe picked
- [x] The menu installs the game where the browser allows it, and explains the steps on iPhones and iPads
- [x] Installed on a real phone, the game opens in full screen (Felipe, 2026-12-28)

**Files:** `src/audio/sfx.ts`, `src/audio/cat/`, `src/ui/menu.ts`, `index.html`

### Task 27: Sound controls and iPhone fixes

**Acceptance criteria:**
- [x] Effects and music have their own switches in the menu, and both are remembered
- [x] The menus play a calm version of the chase tune
- [x] In Chrome on an iPhone no light grey strips around the game (Felipe, 2026-12-28)
- [x] On a silenced iPhone the game is heard (Felipe, 2026-12-28)

**Files:** `src/audio/`, `src/ui/menu.ts`, `src/play.ts`, `index.html`

### Task 28: Four more levels, as plain boxes

Previews and local servers offer all of them; the live site waits until each is drawn (`drawn` in `src/levels/index.ts`).

**Acceptance criteria:**
- [x] Play asks which level to run; the last one is offered first
- [x] Rooftops, stairwell, corner shop and the flat next door can be finished, forgive small mistakes and have their own top 5
- [x] Robot vacuums carry the cat; the apartment plays exactly as before
- [x] The live site offers only levels that are drawn, so this can be merged before they all are
- [x] Felipe has played all four and said for each one: keep, change or drop (keep all four, 2026-12-29)

**Files:** `src/levels/`, `src/game/sim.ts`, `src/ui/menu.ts`, `src/play.ts`, `src/shared/levels.ts`, `index.html`

### Task 29: Rooftops drawn

**Acceptance criteria:**
- [x] Sky, city and thirteen kinds of roof things in the colours of the apartment; the finish is a lit attic window
- [x] Every solid is drawn as exactly its collision box; the level itself is unchanged
- [x] The other levels look exactly as before, and a frame takes no more than 1.3 times as long as in the apartment
- [x] Merged and live (2026-12-29)

**Files:** `src/render/rooftops.ts`, `src/render/scenery.ts`, `src/render/apartment.ts`, `src/levels/rooftops.ts`

### Task 30: Stairwell drawn

**Acceptance criteria:**
- [x] The inside of a tall house: a gallery across the shaft with numbered floors, the house cut open below the cat, eleven kinds of things; the finish is an open door to the roof
- [x] Every solid is drawn as exactly its collision box; the level itself is unchanged
- [x] The other levels look exactly as before, and a frame takes no more than 1.3 times as long as in the apartment
- [ ] Felipe has seen it on a phone

**Files:** `src/render/stairwell.ts`, `src/levels/stairwell.ts`

### Task 31: Corner shop drawn

**Acceptance criteria:**
- [x] The inside of a small shop: the back wall changes with the departments (fruit, tins, freezers, stockroom, drinks, bread, tills), 21 kinds of things; the finish is the open door to the street
- [x] Every solid is drawn as exactly its collision box; the level itself is unchanged
- [x] The other levels look exactly as before, and a frame takes no more than 1.3 times as long as in the apartment
- [ ] Felipe has seen it on a phone

**Files:** `src/render/shop.ts`, `src/levels/shop.ts`

### Task 32: Next door drawn

**Acceptance criteria:**
- [x] A flat full of things: the back wall changes with the rooms (plants, books, music, travels, workshop, kitchen, hall), over 20 kinds of things; a green line on the floor shows how far a vacuum drives; the finish is a tall window with the moon and the neighbour's own cat
- [x] Every solid and every vacuum is drawn as exactly its collision box; the level itself is unchanged
- [x] The other levels look exactly as before, and a frame takes no more than 1.3 times as long as in the apartment
- [ ] Felipe has seen it on a phone

**Files:** `src/render/nextdoor.ts`, `src/levels/neighbour.ts`

### Task 33: The dot never goes inside anything

**Acceptance criteria:**
- [x] In every level, the dot takes the nearest free height where its line runs through a solid or a waiting vacuum; it is caught where it is drawn
- [x] It slides up and down the sides of things instead of jumping
- [x] In every level, chasing the dot still gets at least 2 more catches, costs time, and is worth about as much as a fast run
- [ ] Felipe has played it

**Files:** `src/game/dot.ts`, `src/render/dot.ts`, `src/levels/neighbour.ts`

### Task 34: Go on to the next level

A player asked for it: after a finish, the next level was three presses away.

**Acceptance criteria:**
- [x] The finish screen has buttons for the next level, another run and the menu; one press starts the next level (N on a PC)
- [x] After the last level the button opens the choice of levels
- [x] A run in the top 5 is not lost by pressing it too early
- [ ] Felipe has seen it on a phone

**Files:** `src/ui/finish.ts`, `src/play.ts`, `index.html`

### Task 35: The dog chase

A player asked for it: an endless run with a dog behind the cat, scored on survival time.

**Acceptance criteria:**
- [x] A street of handmade pieces, shuffled anew for every run; harder pieces first, then a faster game
- [x] The dog gains only on mistakes and falls back when the cat sprints; its first touch ends the run
- [x] Chase has its own button beside Play, by touch, mouse and arrow keys; the start menu fits without scrolling from 568x300 up
- [x] The time and the dog's distance are on the screen; the time shown is the one that is saved
- [x] Its own top 5, in seconds; the levels and their texts are unchanged
- [x] The street and the dog are drawn, with an ending in which the cat gets away
- [x] The dog can be heard
- [x] The dog goes through nothing: it leaps over things, runs along their tops or goes flat below them
- [ ] Merged and live
- [ ] Felipe has played it on a phone and on a PC

**Files:** `src/game/chase.ts`, `src/game/pace.ts`, `src/levels/street.ts`, `src/render/street.ts`, `src/render/ending.ts`, `src/dog/`, `src/play.ts`, `src/ui/`, `index.html`
