# catour

Cat + Parkour. A cat chases a laser dot through an apartment at 3 a.m.

Right now an animated cat runs through a gray-box level made of plain rectangles. Add `?view=cat` to the address to see the cat alone in any pose, or `?box` to see its collision box. The idea is in [docs/ideas/catour.md](docs/ideas/catour.md) and the plan in [tasks/plan.md](tasks/plan.md).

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

```bash
npm run dev
```

`npm run check` runs the type check, the build and the tests. The tests also run before every commit.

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
