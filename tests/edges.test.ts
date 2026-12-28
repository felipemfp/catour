// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { paintPastEdges } from "../src/ui/edges";

const CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0.8154.57 Mobile/15E148 Safari/604.1";
const viewport = () => document.querySelector<HTMLMetaElement>("meta[name=viewport]")!.content;
let at: [number, number];
let page: EventTarget & { scrollX: number; scrollY: number; scrollTo(x: number, y: number): void };
let moves: number;

beforeEach(() => {
  document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
  delete document.documentElement.dataset.pastEdges;
  at = [0, 0];
  moves = 0;
  page = Object.defineProperties(new EventTarget(), {
    scrollX: { get: () => at[0] },
    scrollY: { get: () => at[1] },
    scrollTo: { value: (x: number, y: number) => { at = [x, y]; moves++; page.dispatchEvent(new Event("scroll")); } },
  }) as typeof page;
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["Safari on an iPhone", CHROME.replace("CriOS/159.0.8154.57", "Version/18.7")],
  ["the installed game", CHROME.replace(/ CriOS.*/, " Mobile/15E148")],
  ["Chrome on Android", "Mozilla/5.0 (Linux; Android 16) Chrome/145.0 Mobile Safari/537.36"],
])("%s is left as it is", (_, userAgent) => {
  const before = viewport();
  paintPastEdges(userAgent, page as unknown as Window);
  page.dispatchEvent(new Event("resize"));
  expect([document.documentElement.dataset.pastEdges, viewport(), at]).toEqual([undefined, before, [0, 0]]);
});
it("in Chrome on an iPhone there is page beyond the window on every side, also after turning the phone", () => {
  paintPastEdges(CHROME, page as unknown as Window);
  expect(document.documentElement.dataset.pastEdges).toBe("");
  expect(Math.min(...at)).toBeGreaterThan(100); // the widest strip is about 70
  const middle = [...at];
  for (const event of ["resize", "load", "scroll"]) {
    at = [0, 7];
    page.dispatchEvent(new Event(event));
    expect(at, event).toEqual(middle);
  }
});
it("does not scroll again when it is already in the middle, or it would never stop", () => {
  paintPastEdges(CHROME, page as unknown as Window);
  const before = moves;
  page.dispatchEvent(new Event("scroll"));
  at = [at[0] + 0.4, at[1]]; // browsers round
  page.dispatchEvent(new Event("scroll"));
  expect(moves).toBe(before);
});
it("the larger page cannot be zoomed out to fit the window", () => {
  paintPastEdges(CHROME, page as unknown as Window);
  expect(viewport()).toBe("width=device-width, initial-scale=1, viewport-fit=cover, minimum-scale=1");
});
