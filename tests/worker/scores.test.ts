import { applyD1Migrations, reset } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import worker, { type Database } from "../../src/worker/index";

const API = "https://catour.test/api/levels";
const get = (level = "apartment-1") => exports.default.fetch(`${API}/${level}/scores`);
const post = (body: unknown, level = "apartment-1") =>
  exports.default.fetch(`${API}/${level}/scores`, {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
  });
const run = (timeMs = 60_000, more: object = {}) => ({ runId: crypto.randomUUID(), initials: "CAT", timeMs, catches: 0, ...more });
const answer = async (response: Response) => (await response.json()) as { qualified: boolean; error?: string; scores: { initials: string; score: number }[] };
const names = async (level?: string) => (await answer(await get(level))).scores.map((s) => s.initials).join(" ");

beforeEach(async () => {
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

describe("requests", () => {
  it("a known level starts empty", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ scores: [] });
  });
  it.each(["/api/levels/nowhere/scores", "/api/levels/apartment-1", "/api/", "/api/levels/%E0%A4%A/scores", "/api/levels/constructor/scores"])("%s is a 404 with an error", async (path) => {
    const response = await exports.default.fetch(`https://catour.test${path}`);
    expect(response.status).toBe(404);
    expect((await answer(response)).error).toEqual(expect.any(String));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
  it("an unknown level cannot be written to", async () => {
    expect((await post(run(), "nowhere")).status).toBe(404);
  });
  it("other methods are refused", async () => {
    const response = await exports.default.fetch(`${API}/apartment-1/scores`, { method: "DELETE" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, POST");
  });
  it("says so when there is no database, or it fails", async () => {
    const request = () => new Request(`${API}/apartment-1/scores`);
    const broken = { prepare: () => { throw new Error("secret detail"); } } as unknown as Database;
    for (const DB of [undefined, broken]) {
      const response = await worker.fetch(request(), { DB });
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain("secret");
    }
  });
});

describe("the top 5", () => {
  it("stores a run and returns it, with the score worked out by the server", async () => {
    const sent = run(60_000, { catches: 3, score: 999_999 });
    const result = await answer(await post(sent));
    const entry = { initials: "CAT", score: 6600, timeMs: 60_000, catches: 3 };
    expect(result).toEqual({ qualified: true, scores: [entry] });
    expect(await answer(await get())).toEqual({ scores: [entry] });
  });
  it("a sixth run removes the lowest", async () => {
    for (const [i, initials] of ["AAA", "BBB", "CCC", "DDD", "EEE"].entries()) await post(run(70_000 + i * 1000, { initials }));
    expect((await answer(await post(run(60_000, { initials: "NEW" })))).qualified).toBe(true);
    expect(await names()).toBe("NEW AAA BBB CCC DDD");
  });
  it("a run that is too slow is not stored", async () => {
    for (let i = 0; i < 5; i++) await post(run(60_000));
    const result = await answer(await post(run(90_000, { initials: "LOW" })));
    expect(result.qualified).toBe(false);
    expect(result.scores).toHaveLength(5);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM scores").first()).toEqual({ n: 5 });
  });
  it("a tie keeps the earlier run", async () => {
    for (const initials of ["AAA", "BBB", "CCC", "DDD", "EEE"]) await post(run(60_000, { initials }));
    expect((await answer(await post(run(60_000, { initials: "TIE" })))).qualified).toBe(false);
    expect(await names()).toBe("AAA BBB CCC DDD EEE");
  });
  it("sending the same run again changes nothing, in any letter case", async () => {
    const sent = run();
    await post(sent);
    for (const again of [sent, { ...sent, runId: sent.runId.toUpperCase() }, { ...sent, initials: "ZZZ", timeMs: 50_000 }]) {
      expect((await answer(await post(again))).qualified).toBe(true);
      expect(await names()).toBe("CAT");
    }
  });
  it("20 submissions at once leave exactly the best 5", async () => {
    const times = Array.from({ length: 20 }, (_, i) => 60_000 + ((i * 7) % 20) * 1000);
    await Promise.all(times.map((t) => post(run(t))));
    const { scores } = await answer(await get());
    expect(scores.map((s) => s.score)).toEqual([6000, 5900, 5800, 5700, 5600]);
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM scores").first()).toEqual({ n: 5 });
  });
  it("levels do not affect each other", async () => {
    for (let i = 0; i < 5; i++) await post(run(50_000));
    await post(run(90_000, { initials: "BOX" }), "graybox");
    expect(await names("graybox")).toBe("BOX");
    expect(await names()).toBe("CAT CAT CAT CAT CAT");
  });
  it("never shows a run's id, which would let others tamper with retries", async () => {
    expect(await (await post(run())).text()).not.toMatch(/run_?id/i);
  });
});

describe("invalid input gets a 400 and is not stored", () => {
  it.each<[string, unknown]>([
    ["no body", ""],
    ["broken JSON", "{"],
    ["null", null],
    ["a list", []],
    ["a huge body", { ...run(), more: "x".repeat(5000) }],
    ["no run id", run(60_000, { runId: undefined })],
    ["a run id that is not a UUID", run(60_000, { runId: "1" })],
    ["a run id with a line break", run(60_000, { runId: `${crypto.randomUUID()}\n` })],
    ["two initials", run(60_000, { initials: "AB" })],
    ["four initials", run(60_000, { initials: "ABCD" })],
    ["small letters", run(60_000, { initials: "abc" })],
    ["markup", run(60_000, { initials: "<b>" })],
    ["initials with a line break", run(60_000, { initials: "ABC\n" })],
    ["initials in a list", run(60_000, { initials: ["ABC"] })],
    ["too fast", run(44_999)],
    ["too slow", run(600_001)],
    ["half a millisecond", run(60_000.5)],
    ["time as text", run(60_000, { timeMs: "60000" })],
    ["negative catches", run(60_000, { catches: -1 })],
    ["too many catches", run(60_000, { catches: 15 })],
    ["half a catch", run(60_000, { catches: 1.5 })],
    ["no catches given", run(60_000, { catches: undefined })],
  ])("%s", async (_, body) => {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await answer(response)).error).toEqual(expect.any(String));
    expect(await names()).toBe("");
  });
  it("says that a body is too long, whether or not its length is announced", async () => {
    const long = JSON.stringify(run(60_000, { more: "x".repeat(5000) }));
    const stream = () => new Blob([long]).stream();
    for (const init of [{ body: long }, { body: stream(), duplex: "half" }]) {
      const response = await exports.default.fetch(`${API}/apartment-1/scores`, { method: "POST", ...init } as RequestInit);
      expect([response.status, (await answer(response)).error]).toEqual([400, "The body is too long"]);
    }
  });
  it("each level has its own limits", async () => {
    const status = async (timeMs: number, catches: number) => (await post(run(timeMs, { catches }), "graybox")).status;
    expect([await status(20_000, 6), await status(19_999, 0), await status(20_000, 7)]).toEqual([200, 400, 400]);
  });
  it.each([[45_000, 0], [600_000, 14]])("the limits themselves are allowed: %i ms, %i catches", async (timeMs, catches) => {
    expect((await post(run(timeMs, { catches }))).status).toBe(200);
  });
});

describe("the chase", () => {
  it("ranks the longest first, apart from the levels", async () => {
    for (const [initials, timeMs] of [["AAA", 50_000], ["BBB", 200_000], ["CCC", 90_000]] as const) await post(run(timeMs, { initials }), "chase-1");
    const { scores } = await answer(await get("chase-1"));
    expect(scores.map((s) => [s.initials, s.score])).toEqual([["BBB", 20_000], ["CCC", 9000], ["AAA", 5000]]);
    expect(await names()).toBe("");
  });
  it("accepts the shortest one there can be", async () => {
    // The quickest catch that a search over many streets and keys found.
    expect((await post(run(3210), "chase-1")).status).toBe(200);
  });
  it.each([
    ["shorter than the dog needs", run(2000)],
    ["longer than any chase", run(600_001)],
    ["with a catch, where there is no dot", run(60_000, { catches: 1 })],
  ])("refuses a run %s", async (_, body) => expect((await post(body, "chase-1")).status).toBe(400));
});
