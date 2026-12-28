import { build } from "vite";
import { expect, it } from "vitest";
import page from "../index.html?raw";
import manifest from "../public/manifest.webmanifest?raw";
import { PICTURES } from "../art/pictures";
import { pictures } from "../art/plugin";

const LIVE = "https://catour.felipemfp.dev/";
const tag = (name: string) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`).exec(page)?.[1];
/** Width and height as written in the file itself. */
const size = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

it("the link preview exists at the address and size that the page states", () => {
  const image = tag("og:image")!;
  expect(image.startsWith(LIVE)).toBe(true); // services do not resolve relative addresses
  const png = PICTURES[image.slice(LIVE.length)]!();
  expect(size(png)).toEqual([tag("og:image:width"), tag("og:image:height")].map(Number));
  expect(png.length).toBeLessThan(300_000); // WhatsApp ignores larger ones
});
it("the page tells every service what it needs", () => {
  for (const name of ["description", "og:title", "og:description", "og:image:alt", "og:type"]) expect(tag(name), name).toBeTruthy();
  expect([tag("og:url"), tag("twitter:card")]).toEqual([LIVE, "summary_large_image"]);
});
const headScript = (about: string) => [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!).find((s) => s.includes(about))!;
it.each([
  ["Chrome on an iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/145.0.0.0 Mobile/15E148 Safari/604.1", false],
  ["Safari on an iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1", true],
  ["the installed game on an iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148", true],
  ["Chrome on Android", "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36", true],
])("%s: does the page reach under the notch?", (_, userAgent, reaches) => {
  const viewport = { content: tag("viewport")! };
  new Function("navigator", "document", headScript("CriOS"))({ userAgent }, { querySelector: (what: string) => (what.includes("viewport") ? viewport : null) });
  expect(viewport.content.includes("viewport-fit=cover")).toBe(reaches);
  expect(viewport.content).toContain("width=device-width, initial-scale=1");
});
it("the page itself keeps an install offer that comes before the game is loaded", () => {
  const target = Object.assign(new EventTarget(), { installOffer: null });
  new Function("window", headScript("beforeinstallprompt"))(target);
  const offer = new Event("beforeinstallprompt", { cancelable: true });
  target.dispatchEvent(offer);
  expect([target.installOffer, offer.defaultPrevented]).toEqual([offer, true]);
});
it("every icon that is linked exists in its stated size", () => {
  const linked = [
    ...JSON.parse(manifest).icons.map((icon: { src: string; sizes: string }) => [icon.src, icon.sizes]),
    ...[...page.matchAll(/sizes="(\S+)" href="(\/icon\S+)"/g)].map((m) => [m[2], m[1]]),
    [/apple-touch-icon" href="(\S+)"/.exec(page)![1], "180x180"],
  ];
  expect(linked).toHaveLength(5);
  for (const [src, sizes] of linked) expect(size(PICTURES[src.slice(1)]!()).join("x"), src).toBe(sizes);
});
it("the built page finds every file it points to: pictures, manifest and one font", async () => {
  const built = await build({ configFile: false, logLevel: "silent", plugins: [pictures()], build: { write: false } });
  const { output } = built as Extract<typeof built, { output: unknown }>;
  const html = String((output.find((file) => file.fileName === "index.html") as { source: unknown }).source);
  const files = new Set(["manifest.webmanifest", ...output.map((file) => file.fileName)]);
  const wanted = [...html.matchAll(/(?:href|src|content)="(?:https:\/\/catour\.felipemfp\.dev)?\/([^"]+)"/g)].map((m) => m[1]!);
  expect(wanted.filter((name) => !files.has(name))).toEqual([]);
  for (const name of ["link-preview.png", "icon-180.png", "manifest.webmanifest"]) expect(wanted).toContain(name);
  const fonts = output.map((file) => `/${file.fileName}`).filter((name) => name.endsWith(".woff2"));
  expect(fonts).toHaveLength(1);
  expect(html).toMatch(/font-display:\s*swap/); // text can be read before the font arrives
  // Preloaded, and the same file that the styles use.
  expect(html.split(fonts[0]!).length - 1).toBe(2);
});
