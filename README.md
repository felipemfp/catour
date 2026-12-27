# catour

Cat + Parkour. A cat chases a laser dot through an apartment at 3 a.m.

Right now a cat chases a laser dot through one apartment at 3 a.m. The run is scored on time and catches, and the best 5 runs go on a leaderboard. The leaderboard is not online yet; it works locally. Add `?view=cat` to the address to see the cat alone in any pose, `?box` to see its collision box, or `?level=graybox` for the old test level. The idea is in [docs/ideas/catour.md](docs/ideas/catour.md) and the plan in [tasks/plan.md](tasks/plan.md).

## Play

| Move | Phone | PC |
|---|---|---|
| Leap, or kick off a wall | swipe up | W |
| Slip under a gap, or drop faster | swipe down | S |
| Pounce: sprint on the ground, then leap for a longer jump | swipe right | D |
| Claw: brake, or cling to a purple wall | swipe left | A |

Press R or the Restart button to start over. Phones play in landscape.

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
