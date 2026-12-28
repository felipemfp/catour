// These ids are not secret: using them needs a login to the Cloudflare account.
export const LIVE = { id: "7d3a2000-b47b-4818-a061-4bf2a51bca77", name: "catour" };
export const PREVIEW = { id: "98a49949-0b28-45d2-a754-92f53ace4712", name: "catour-preview" };
/** Exists only on the developer's computer. */
export const LOCAL = { id: "00000000-0000-4000-8000-000000000000", name: "catour-local" };

interface Build {
  mode: string | undefined;
  isPreview: boolean | undefined;
  /** The branch that Cloudflare is building, or undefined elsewhere. */
  branch: string | undefined;
}

/** Test runs must never reach the live leaderboard, so any doubt leads away from it. */
export function databaseFor({ mode, isPreview, branch }: Build) {
  if (mode !== "production") return LOCAL;
  return isPreview || (branch !== undefined && branch !== "main") ? PREVIEW : LIVE;
}
