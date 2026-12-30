import { rulesOf, type LevelRules } from "../shared/levels";
import { scoreOf } from "../shared/score";
import { TOP, type Entry } from "../shared/leaderboard";

/** The part of Cloudflare's D1 database that is used here. */
export interface Database {
  prepare(sql: string): Statement;
  batch<T>(statements: Statement[]): Promise<{ results: T[] }[]>;
}
interface Statement {
  bind(...values: unknown[]): Statement;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
}
interface Row { run_id: string; initials: string; score: number; time_ms: number; catches: number }
interface Submission { runId: string; initials: string; timeMs: number; catches: number }

const MAX_TIME_MS = 600_000;
const MAX_BODY = 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const RANKED = `SELECT run_id, initials, score, time_ms, catches FROM scores WHERE level_id = ?1 ORDER BY score DESC, id ASC LIMIT ${TOP}`;

const reply = (body: object, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
const problem = (status: number, error: string, headers?: Record<string, string>) => reply({ error }, status, headers);
const entry = (row: Row): Entry => ({ initials: row.initials, score: row.score, timeMs: row.time_ms, catches: row.catches });
const whole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/** Returns the submission, or what is wrong with it. */
function check(text: string, rules: LevelRules): Submission | string {
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(text);
  } catch {
    return "The body is not JSON";
  }
  const { runId, initials, timeMs, catches } = body ?? {};
  const id = typeof runId === "string" ? runId.toLowerCase() : "";
  if (!UUID.test(id)) return "runId must be a UUID";
  if (typeof initials !== "string" || !/^[A-Z]{3}$/.test(initials)) return "initials must be three letters, A to Z";
  if (!whole(timeMs, rules.minTimeMs, MAX_TIME_MS)) return "timeMs is not possible";
  if (!whole(catches, 0, rules.maxCatches)) return "catches is not possible";
  return { runId: id, initials, timeMs, catches };
}

/** Adds the run, removes all but the best, and reads the result, as one transaction. */
async function submit(db: Database, rules: LevelRules, run: Submission) {
  const levelId = rules.id;
  const [, , ranked] = await db.batch<Row>([
    db.prepare("INSERT OR IGNORE INTO scores (level_id, run_id, initials, score, time_ms, catches) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(levelId, run.runId, run.initials, scoreOf(rules, run.timeMs, run.catches), run.timeMs, run.catches),
    db.prepare(`DELETE FROM scores WHERE level_id = ?1 AND id NOT IN (
      SELECT id FROM scores WHERE level_id = ?1 ORDER BY score DESC, id ASC LIMIT ${TOP})`).bind(levelId),
    db.prepare(RANKED).bind(levelId),
  ]);
  const rows = ranked!.results;
  return { qualified: rows.some((row) => row.run_id === run.runId), scores: rows.map(entry) };
}

export default {
  async fetch(request: Request, env: { DB?: Database }): Promise<Response> {
    const levelId = /^\/api\/levels\/([^/]+)\/scores$/.exec(new URL(request.url).pathname)?.[1];
    const rules = levelId === undefined ? undefined : rulesOf(levelId);
    if (!rules) return problem(404, "Not found");
    if (request.method !== "GET" && request.method !== "POST") {
      return problem(405, "Method not allowed", { allow: "GET, POST" });
    }

    let run: Submission | string | null = null;
    if (request.method === "POST") {
      const announced = Number(request.headers.get("content-length") ?? 0);
      const text = announced > MAX_BODY ? null : await request.text();
      run = text === null || text.length > MAX_BODY ? "The body is too long" : check(text, rules);
      if (typeof run === "string") return problem(400, run);
    }

    try {
      if (!env.DB) throw new Error("No database is connected");
      if (run) return reply(await submit(env.DB, rules, run));
      const { results } = await env.DB.prepare(RANKED).bind(rules.id).all<Row>();
      return reply({ scores: results.map(entry) });
    } catch (error) {
      console.error("Leaderboard failed", error);
      return problem(503, "The leaderboard is unavailable");
    }
  },
};
