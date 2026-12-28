import { expect, it } from "vitest";
import { databaseFor, LIVE, LOCAL, PREVIEW } from "../databases";

it.each([
  ["the live build on Cloudflare", { mode: "production", isPreview: false, branch: "main" }, LIVE],
  ["npm run deploy by hand", { mode: "production", isPreview: false, branch: undefined }, LIVE],
  ["a pull request", { mode: "production", isPreview: true, branch: "feature" }, PREVIEW],
  ["a preview by hand", { mode: "production", isPreview: true, branch: undefined }, PREVIEW],
  ["a preview of main", { mode: "production", isPreview: true, branch: "main" }, PREVIEW],
  ["a branch build that is not marked as a preview", { mode: "production", isPreview: false, branch: "feature" }, PREVIEW],
  ["the dev server", { mode: "development", isPreview: false, branch: undefined }, LOCAL],
  ["the tests, also on Cloudflare", { mode: "test", isPreview: false, branch: "main" }, LOCAL],
  ["an unknown mode", { mode: undefined, isPreview: false, branch: undefined }, LOCAL],
])("%s", (_, build, database) => expect(databaseFor(build)).toBe(database));

it("the three databases are different", () => {
  expect(new Set([LIVE.id, PREVIEW.id, LOCAL.id]).size).toBe(3);
});
