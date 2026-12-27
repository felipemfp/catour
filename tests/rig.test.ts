import { expect, it } from "vitest";
import { gallop, STRIDE } from "../src/cat/poses";
import { BONES, solve, type Skeleton } from "../src/cat/rig";
import type { Point } from "../src/game/types";

const FRAMES = 240;
const cycle = Array.from({ length: FRAMES }, (_, i) => solve(gallop(i / FRAMES)));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function joints(s: Skeleton): Point[] {
  return [s.hip, s.mid, s.chest, s.head, ...s.legs.flatMap((l) => [l.root, l.knee, l.ankle, l.toe])];
}

it("leg bones keep their length in every frame", () => {
  for (const s of cycle) {
    s.legs.forEach((leg, i) => {
      const [upper, lower, foot] = i < 2 ? BONES.hind : BONES.front;
      expect(distance(leg.root, leg.knee)).toBeCloseTo(upper, 6);
      expect(distance(leg.knee, leg.ankle)).toBeCloseTo(lower, 6);
      expect(distance(leg.ankle, leg.toe)).toBeCloseTo(foot, 6);
    });
  }
});

it("feet on the ground slide less than 2 cm", () => {
  for (let leg = 0; leg < 4; leg++) {
    let stance: number[] = [];
    let longest = 0;
    for (let i = 0; i <= FRAMES * 2; i++) {
      const toe = cycle[i % FRAMES]!.legs[leg]!.toe;
      if (toe.y < 0.004) {
        stance.push(toe.x + (i / FRAMES) * STRIDE);
        longest = Math.max(longest, stance.length);
        expect(Math.max(...stance) - Math.min(...stance)).toBeLessThan(0.02);
      } else stance = [];
    }
    expect(longest / FRAMES, "each foot really stands on the ground").toBeGreaterThan(0.1);
  }
});

it("never goes through the floor", () => {
  for (const s of cycle) for (const p of joints(s)) expect(p.y).toBeGreaterThan(-0.002);
});

it("repeats without a jump", () => {
  for (let i = 0; i < FRAMES; i++) {
    const a = joints(cycle[i]!);
    joints(cycle[(i + 1) % FRAMES]!).forEach((p, j) => expect(distance(a[j]!, p)).toBeLessThan(0.02));
  }
});

it("gathers and stretches like a galloping cat", () => {
  const spans = cycle.map((s) => (s.legs[2]!.toe.x + s.legs[3]!.toe.x - s.legs[0]!.toe.x - s.legs[1]!.toe.x) / 2);
  expect(Math.max(...spans)).toBeGreaterThan(0.4);
  expect(Math.min(...spans)).toBeLessThan(0.05);
  // How far the back rises above a straight line from hip to chest.
  const arch = (i: number) => cycle[i]!.mid.y - (cycle[i]!.hip.y + cycle[i]!.chest.y) / 2;
  expect(arch(spans.indexOf(Math.min(...spans)))).toBeGreaterThan(arch(spans.indexOf(Math.max(...spans))) + 0.03);
});

it("paws lie flat on the ground, bend while they swing and never dig in", () => {
  for (let leg = 0; leg < 4; leg++) {
    const angles = cycle.map((s) => {
      const { toe, tip } = s.legs[leg]!;
      expect(tip.y).toBeGreaterThan(-0.005);
      const angle = Math.atan2(tip.y - toe.y, tip.x - toe.x);
      if (toe.y < 0.001) expect(Math.abs(angle)).toBeLessThan(0.1);
      return angle;
    });
    expect(Math.min(...angles), `leg ${leg} folds its paw`).toBeLessThan(-1.2);
  }
});

it("a front paw folds under the leg, then opens before it lands", () => {
  // The angle between the foot and the paw: negative is folded under, positive is opened.
  const bend = (s: Skeleton) => {
    const { ankle, toe, tip } = s.legs[2]!;
    const a = Math.atan2(tip.y - toe.y, tip.x - toe.x) - Math.atan2(toe.y - ankle.y, toe.x - ankle.x);
    return Math.atan2(Math.sin(a), Math.cos(a));
  };
  const lifted = cycle.filter((s) => s.legs[2]!.toe.y > 0.07);
  expect(Math.min(...lifted.map(bend))).toBeLessThan(-0.9);
  expect(Math.max(...lifted.map(bend))).toBeGreaterThan(0.3);
});

it("keeps the head level", () => {
  const heights = cycle.map((s) => s.head.y);
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.01);
});
