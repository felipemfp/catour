import type { Entry } from "../shared/leaderboard";

export interface Submission { runId: string; initials: string; timeMs: number; catches: number }
export interface Ranked { qualified: boolean; scores: Entry[] }
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** Loading holds up the next run, so it gives up sooner than saving. */
const LOAD_MS = 3000;
const SAVE_MS = 8000;
const url = (levelId: string) => `/api/levels/${levelId}/scores`;
const browser: Fetcher = (...args) => fetch(...args);

/** The level's best runs, or null if the leaderboard cannot be reached. */
export async function fetchScores(levelId: string, fetcher = browser): Promise<Entry[] | null> {
  try {
    const response = await fetcher(url(levelId), { signal: AbortSignal.timeout(LOAD_MS) });
    const body = (await response.json()) as { scores?: Entry[] };
    return response.ok && Array.isArray(body.scores) ? body.scores : null;
  } catch {
    return null;
  }
}

/** Sends a run. "refused" means that trying again will not help. */
export async function submitRun(levelId: string, run: Submission, fetcher = browser): Promise<Ranked | "refused" | "failed"> {
  try {
    const response = await fetcher(url(levelId), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(run),
      signal: AbortSignal.timeout(SAVE_MS),
    });
    if (response.status === 400 || response.status === 404) return "refused";
    const body = (await response.json()) as Ranked;
    return response.ok && Array.isArray(body.scores) ? body : "failed";
  } catch {
    return "failed";
  }
}

/** `crypto.randomUUID` is missing when a phone opens the dev server without HTTPS. */
export function newRunId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
