import { expect, it } from "vitest";
import { isApple, screenOptions } from "../src/ui/menu";

const android = { touch: true, canFullscreen: true, apple: false, installed: false };
const iPhone = { ...android, canFullscreen: false, apple: true };
const offers = (device: typeof android) => {
  const { fullscreen, homeScreen } = screenOptions(device);
  return [fullscreen, homeScreen];
};

it("offers full screen on phones that support it", () => expect(offers(android)).toEqual([true, false]));
it("explains the home screen on iPhones", () => expect(offers(iPhone)).toEqual([false, true]));
it("explains it on iPads too, which also have full screen", () => {
  expect(offers({ ...android, apple: true })).toEqual([true, true]);
});
it("offers nothing on a PC, or once opened from the home screen", () => {
  expect(offers({ ...android, touch: false })).toEqual([false, false]);
  expect(offers({ ...android, installed: true })).toEqual([false, false]);
  expect(offers({ ...iPhone, installed: true })).toEqual([false, false]);
});

it.each([
  ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)", 5, true],
  ["iPad", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15", 5, true],
  ["iPad asking for the mobile page", "Mozilla/5.0 (iPad; CPU OS 19_0 like Mac OS X)", 5, true],
  ["Mac", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15", 0, false],
  ["Android", "Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/145.0", 5, false],
  ["Windows with a touch screen", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/145.0", 10, false],
])("knows an iPhone or iPad: %s", (_, userAgent, touchPoints, expected) => {
  expect(isApple(userAgent, touchPoints)).toBe(expected);
});
