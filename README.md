# catour

Cat + Parkour. A cat chases a laser dot through an apartment at 3 a.m.

Right now this is a gray-box level made of plain rectangles, to find out whether the movement is fun. The idea is in [docs/ideas/catour.md](docs/ideas/catour.md) and the plan in [tasks/plan.md](tasks/plan.md).

## Play

| Move | Phone | PC |
|---|---|---|
| Leap, or kick off a wall | swipe up | W |
| Slip under a gap, or drop faster | swipe down | S |
| Pounce forward | swipe right | D |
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

The game is a Cloudflare Worker that serves static files. Sign in once with `npx wrangler login`, then:

```bash
npm run deploy
```
