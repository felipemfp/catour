import { expect, it } from "vitest";
import { sweepX, sweepY } from "../src/game/collide";
import type { Solid } from "../src/game/types";
import { level, play } from "./helpers";

const low: Solid = { x: 10, y: 0, w: 1, h: 0.4 };
const tall: Solid = { x: 10, y: 0, w: 1, h: 2 };
const gap: Solid = { x: 10, y: 0.2, w: 2, h: 1 };
const empty = play(level(30)).end.tick;

it("finishes with no input past a low block, a tall block and a low gap", () => {
  const { phases } = play(level(40, low, { ...tall, x: 20 }, { ...gap, x: 30 }));
  expect(phases.filter((p) => p === "stumble")).toHaveLength(3);
  expect(phases.filter((p) => p === "scramble")).toHaveLength(2);
  expect(phases.filter((p) => p === "squeeze")).toHaveLength(1);
});

it.each([["low block", low], ["tall block", tall], ["low gap", gap]])("a %s costs time", (_n, solid) => {
  expect(play(level(30, solid)).end.tick).toBeGreaterThan(empty + 40);
});

it("a taller block costs more than a low one", () => {
  expect(play(level(30, tall)).end.tick).toBeGreaterThan(play(level(30, low)).end.tick);
});

it("climbs a second block standing on the first", () => {
  play(level(30, tall, { x: 10, y: 2, w: 1, h: 1 }));
  play(level(30, { ...tall, w: 4 }, { x: 11, y: 2, w: 1, h: 1 }));
});

it("squeezes through a gap on top of a block", () => {
  const { phases } = play(level(30, { x: 10, y: 0, w: 5, h: 1 }, { x: 12, y: 1.2, w: 2, h: 1 }));
  expect(phases).toContain("squeeze");
});

it("a sweep stops at a thin solid however fast the cat is", () => {
  const thin = [{ x: 5, y: 0, w: 0.01, h: 0.01 }];
  expect(sweepX(0, 0, 0.3, 100, thin)).toEqual({ to: 4.5, hit: thin[0] });
  expect(sweepX(9, 0, 0.3, -100, thin)).toEqual({ to: 5.01, hit: thin[0] });
  expect(sweepY(5, 9, 0.3, -100, thin)).toEqual({ to: 0.01, hit: true });
  expect(sweepY(5, -1, 0.3, 100, thin)).toEqual({ to: -0.3, hit: true });
});
