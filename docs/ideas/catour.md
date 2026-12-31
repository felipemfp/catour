# Catour

## Problem Statement

How might we make a tiny browser game where moving like a cat feels so good that friends keep saying "one more run"?

**For:** Felipe and friends, on phones and PCs.
**Success:** it feels great to play. The sign to look for is friends restarting without being asked.

## Recommended Direction

A black cat silhouette chases a laser dot through a dark apartment at 3 a.m. It takes the flow of Vector and turns the chase around: the cat is the hunter. The dot traces a good route, so it teaches the level without a tutorial, and it pulls away when the cat loses momentum.

The cat never dies. A bad landing becomes a mid-air twist and a stumble that costs speed. Every run reaches the end of the level, so every run earns a score. Only the dog chase, added later, ends when the dog catches up: the cat gets away unharmed, and the score is how long that took.

The cat runs automatically. Four moves work the same way on both devices:

| Move | Phone | PC | What the cat does |
|---|---|---|---|
| Leap | swipe up | W | Jumps, or kicks off a wall if touching one |
| Slip | swipe down | S | Slides under furniture, or drops faster in the air |
| Pounce | swipe right | D | Sprints on the ground; leaping out of it jumps farther |
| Claw | swipe left | A | Digs in to brake, or clings to curtains and shelves |

**Scoring:** a faster finish scores higher, and each dot caught adds a bonus. After a catch, a new dot appears further ahead, so one run can hold several catches.

**Leaderboard:** each level stores only its five best runs across all players. A run that makes the top 5 asks for three initials, arcade style, and pushes out the lowest score. Any other run shows the player's score and the points needed to get in. On a tie, the earlier score keeps its place. The same initials can appear more than once, because initials do not identify a player.

## Key Assumptions to Validate

Dealbreakers:

- [ ] **Running is fun without art.** Build a gray-box level. Felipe should want to replay it 10 times.
- [ ] **A code-drawn cat moves convincingly.** Show run, leap and landing on their own. Friends should say "cat" without being told.

Important:

- [ ] **Chasing the dot creates tension without death.** Watch whether friends try to catch it, or ignore it and just run.
- [ ] **Speed and catches pull against each other.** If the fastest route also catches every dot, the bonus adds no decision. Compare a pure speed run with a pure catch run; neither should always win.
- [ ] **Swipes feel immediate.** Test on real phones, triggering during the swipe rather than when the finger lifts.

## MVP Scope

In:

- One handcrafted apartment level, 60-90 seconds long
- Four moves, stumble recovery and instant restart
- The laser dot, with a bonus for each catch
- The cat silhouette, drawn and animated in code
- Landscape only on phones, with a "rotate your phone" screen in portrait
- A top-5 leaderboard, with three-initial entry for runs that make it
- Basic sound

Technology: TypeScript and Canvas, hosted on Cloudflare. The leaderboard needs a small backend: a Worker with a D1 database. Each score stores its level ID, so new levels get their own top 5 without rework. The server decides whether a run qualifies, because another player may take the spot while initials are being typed.

Build order:

1. Gray-box movement. **Stop and rethink here if it is not fun.**
2. Cat rig and animation
3. Apartment level, dot and scoring
4. Leaderboard
5. Sound and polish

If the weekend or two runs short, cut apartment detail first. Do not cut animation or controls.

## Not Doing (and Why)

- **More levels in the MVP:** they come later, each handcrafted. The first must prove the movement.
- **Generated levels:** flow comes from handcrafted spacing. The dog chase is endless, but made of handcrafted pieces in a shuffled order.
- **Accounts or logins:** three initials are enough for friends. Two people can share the same initials.
- **Serious anti-cheat:** the browser reports the score, so a determined player can fake one. The server rejects impossible scores, and that is enough among friends.
- **Friends' cats and ghost races:** a strong second release, once running is fun.
- **Trick shop and progression:** they would mask weak movement.
- **Portrait play:** too little of the level is visible ahead of the cat.
- **Soft-body cat:** too risky for a weekend project.

## Open Questions

- How many points is a catch worth, measured in seconds of finish time? Settle this by playing the gray box.
