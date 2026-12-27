import { expect, it } from "vitest";
import { promptFor } from "../src/ui/start";

const android = { touch: true, canFullscreen: true, iPhone: false, alreadyFull: false, hintSeen: false };
const iPhone = { ...android, canFullscreen: false, iPhone: true };

it("offers full screen on phones that support it, on every visit", () => {
  expect(promptFor(android)).toBe("fullscreen");
  expect(promptFor({ ...android, hintSeen: true })).toBe("fullscreen");
});
it("explains the home screen on iPhones, once", () => {
  expect(promptFor(iPhone)).toBe("home-screen");
  expect(promptFor({ ...iPhone, hintSeen: true })).toBeNull();
});
it("stays away when there is nothing to offer", () => {
  expect(promptFor({ ...android, touch: false })).toBeNull();
  expect(promptFor({ ...android, alreadyFull: true })).toBeNull();
  expect(promptFor({ ...iPhone, alreadyFull: true })).toBeNull();
  expect(promptFor({ ...android, canFullscreen: false })).toBeNull();
});
