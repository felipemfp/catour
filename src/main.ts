// `?view=cat` shows the cat alone; anything else is the game.
if (new URLSearchParams(location.search).get("view") === "cat") {
  const { showCat } = await import("./cat/viewer");
  showCat(document.querySelector<HTMLCanvasElement>("#game")!);
} else {
  await import("./play");
}

export {};
