import { expect, it } from "vitest";
import { secondsAt } from "../src/game/pace";
import { street } from "../src/levels/street";
import { flee, randomly } from "./runner";

it("beginners, average and very good players last clearly different times", () => {
  const median = (error: number, misses: number) => {
    const times = Array.from({ length: 40 }, (_, i) => secondsAt(flee(street(i + 1), { error, misses, random: randomly(i + 7) }).end.tick));
    return times.sort((a, b) => a - b)[20]!;
  };
  const [beginner, average, good] = [median(110, 0.25), median(60, 0.07), median(30, 0.01)];
  expect(beginner).toBeGreaterThan(20);
  expect(beginner).toBeLessThan(50);
  expect(average).toBeGreaterThan(50);
  expect(average).toBeLessThan(120);
  expect(good).toBeGreaterThan(120);
  expect(good).toBeLessThan(300);
}, 20_000);
