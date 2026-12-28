import { expect, it } from "vitest";
import { screenOptions } from "../src/ui/menu";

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
