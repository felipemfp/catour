import { expect, it } from "vitest";
import page from "../index.html?raw";
import manifest from "../public/manifest.webmanifest?raw";
import { PICTURES } from "../art/pictures";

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
it("every icon that is linked exists in its stated size", () => {
  const linked = [
    ...JSON.parse(manifest).icons.map((icon: { src: string; sizes: string }) => [icon.src, icon.sizes]),
    ...[...page.matchAll(/sizes="(\S+)" href="(\/icon\S+)"/g)].map((m) => [m[2], m[1]]),
    [/apple-touch-icon" href="(\S+)"/.exec(page)![1], "180x180"],
  ];
  expect(linked).toHaveLength(5);
  for (const [src, sizes] of linked) expect(size(PICTURES[src.slice(1)]!()).join("x"), src).toBe(sizes);
});
