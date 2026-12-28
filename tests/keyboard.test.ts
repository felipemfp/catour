import { expect, it } from "vitest";
import { moveForKey } from "../src/input/keyboard";

const key = (code: string, extra = {}) => ({ code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...extra });

it("maps W, S, D and A to the four moves", () => {
  expect(["KeyW", "KeyS", "KeyD", "KeyA"].map((c) => moveForKey(key(c)))).toEqual(["leap", "slip", "pounce", "claw"]);
});
it("maps the arrows to the same moves", () => {
  expect(["ArrowUp", "ArrowDown", "ArrowRight", "ArrowLeft"].map((c) => moveForKey(key(c)))).toEqual(["leap", "slip", "pounce", "claw"]);
});
it("holding a key triggers nothing more", () => expect(moveForKey(key("KeyW", { repeat: true }))).toBeNull());
it("leaves browser shortcuts alone", () => {
  expect(moveForKey(key("KeyS", { ctrlKey: true }))).toBeNull();
  expect(moveForKey(key("KeyW", { metaKey: true }))).toBeNull();
});
