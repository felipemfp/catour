import type { Move } from "../game/types";

const KEYS: Record<string, Move> = {
  KeyW: "leap", KeyS: "slip", KeyD: "pounce", KeyA: "claw",
  ArrowUp: "leap", ArrowDown: "slip", ArrowRight: "pounce", ArrowLeft: "claw",
};

type Key = Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey">;

export function moveForKey(key: Key): Move | null {
  if (key.repeat || key.ctrlKey || key.metaKey || key.altKey) return null;
  return KEYS[key.code] ?? null;
}

export function listenToKeyboard(onMove: (move: Move) => void): void {
  window.addEventListener("keydown", (event) => {
    const move = moveForKey(event);
    if (move) onMove(move);
  });
}
