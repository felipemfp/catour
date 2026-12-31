# catour

Cat + Parkour. Play it at [catour.felipemfp.dev](https://catour.felipemfp.dev).

A cat chases a laser dot at 3 a.m. The run is scored on time and catches, and the best 5 runs of each level go on its leaderboard. In the chase it is the other way round: a dog is after the cat, and only the time it gets away counts. Add `?view=cat` to the address to see the cat alone in any pose, `?box` to see its collision box, `?fps` to measure how smoothly it runs and what froze it, or `?level=` with a level's id to open only that one (`chase-1` is the chase, `graybox` the old test level). The idea is in [docs/ideas/catour.md](docs/ideas/catour.md) and the plan in [tasks/plan.md](tasks/plan.md).

## Play

| Move | Phone | PC |
|---|---|---|
| Leap, or kick off a wall | swipe up | W or ↑ |
| Slip under a gap, or drop faster | swipe down | S or ↓ |
| Sprint on the ground, then leap for a longer jump | swipe right | D or → |
| Claw: brake, or hold on to something purple | swipe left | A or ← |

**Curtains, coats and anything else purple:** leap at it, claw to hold on, leap up. If the cat touches purple again, claw and leap again. This works from any distance and leaves a second to react.

Play asks which level to run: the apartment, the rooftops, the stairwell, the corner shop or the flat next door. In the flat next door, green lights mark robot vacuums: get on one, then leap and slip to stay on.

**Chase** is a street without an end, and a new one every run. The dog comes closer whenever the cat stumbles, brakes or slips for nothing, and falls back a little when it sprints. After 90 seconds everything slowly gets faster. The number beside the dog's head is how many metres it is behind; at 0 the run is over, and the cat gets away unharmed. The longest times make the top 5.

The very first Play or Chase starts a short training, which can be skipped and is always in the menu. It has no leaderboard.

P or Escape pauses, R or the Restart button starts over, N goes on to the next level after a finish, and M or the speaker button mutes. The menu turns effects and music on and off separately. Phones play in landscape.

The menu has an "Install app" button in browsers that allow it. On iPhones and iPads it says "Add to home" and shows the steps, because Apple lets no page do it by itself.

## Develop

Needs Node 22.19 or newer.

```bash
npm ci
```

The leaderboard needs a local database. Create it once:

```bash
npm run db:local
```

```bash
npm run dev
```

Without it the game still runs, and says that the leaderboard is unavailable.

`npm run check` runs the type check, the build and all tests. The game's tests also run before every commit; the leaderboard server's tests are `npm run test:worker`.

The street of the chase is put together from handmade pieces in `src/levels/street.ts`, in an order drawn anew for every run. The dog's rules are in `src/game/chase.ts`, and how the game gets faster in `src/game/pace.ts`. How the dog leaps over things, runs along them or goes flat below them is in `src/dog/path.ts`; it is only a picture, and the rules do not know about it.

A level is one file in `src/levels`, listed in `src/levels/index.ts` (the live site offers it once `drawn` is true), with its limits for the server in `src/shared/levels.ts`. How its place looks is a `Scenery` in `src/render`: near-black is solid, mid-blue is only decoration, and purple can be climbed. `tests/levels.test.ts` finds good runs by itself and checks that a level can be finished, forgives small mistakes and makes both speed and catches worth it.

The icons and the picture for shared links are drawn by `art/pictures.ts` when building, with the game's own drawing code. To see them, open `/link-preview.png` on the dev server.

Music and most sounds are made in code. The cat's cries are two short public domain recordings, the only binary files in the repository; [src/audio/cat/README.md](src/audio/cat/README.md) says where they come from.

## Deploy

The game runs at [catour.felipemfp.dev](https://catour.felipemfp.dev) as a Cloudflare Worker, described in `cloudflare.config.ts`. Sign in once with `npx cf auth login`, then:

```bash
npm run deploy
```

Merging to `main` deploys the live game automatically. Every pull request gets its own preview, and Cloudflare posts the link as a comment.

To make a preview by hand, without touching the live game:

```bash
npm run preview
```

## The leaderboard's databases

The live game uses the D1 database `catour`. Previews use `catour-preview`, so test runs never reach the real list. `databases.ts` decides which one a build gets.

A new file in `migrations/` must be applied by hand before the code that needs it is merged:

```bash
npm run db:preview
```

```bash
npm run db:live
```

To delete a bad score, first find its `id`:

```bash
npx cf d1 raw 7d3a2000-b47b-4818-a061-4bf2a51bca77 --sql "SELECT id, level_id, initials, score FROM scores ORDER BY level_id, score DESC"
```

Then delete that row, with its `id` in place of `0`:

```bash
npx cf d1 raw 7d3a2000-b47b-4818-a061-4bf2a51bca77 --sql "DELETE FROM scores WHERE id = 0"
```

A run that was pushed out of the top 5 is gone, so deleting a score leaves a free place.
