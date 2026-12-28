import type { Move } from "../game/types";

type Direction = "up" | "down" | "left" | "right";
interface MoveHelp { name: string; swipe: Direction; key: string; does: string }

/** How each move is made and what it is for. The menu and the training both use this. */
export const MOVES: Record<Move, MoveHelp> = {
  leap: { name: "Leap", swipe: "up", key: "W", does: "over things, off walls" },
  slip: { name: "Slip", swipe: "down", key: "S", does: "under gaps" },
  pounce: { name: "Sprint", swipe: "right", key: "D", does: "for longer leaps" },
  claw: { name: "Claw", swipe: "left", key: "A", does: "hold on to purple, brake" },
};
const ARROWS: Record<Direction, string> = { up: "↑", down: "↓", left: "←", right: "→" };

export const usesTouch = () => matchMedia("(pointer: coarse)").matches;

/** "Swipe up" on a phone, the two keys on a PC. */
export function control(move: Move, touch: boolean): HTMLElement {
  const { swipe, key } = MOVES[move];
  const how = document.createElement("span");
  how.className = "control";
  const arrow = document.createElement("kbd");
  arrow.textContent = ARROWS[swipe];
  if (touch) {
    arrow.className = "swipe";
    arrow.ariaHidden = "true";
    how.append(arrow, ` Swipe ${swipe}`);
  } else {
    const letter = document.createElement("kbd");
    letter.textContent = key;
    how.append(letter, " or ", arrow);
  }
  return how;
}
