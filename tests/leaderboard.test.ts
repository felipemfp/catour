import { describe, expect, it, vi } from "vitest";
import { fetchScores, newRunId, submitRun, type Submission } from "../src/net/leaderboard";
import { pointsNeeded, type Entry } from "../src/shared/leaderboard";
import { Results, type Api, type FinishedRun } from "../src/ui/results";

const entry = (score: number, initials = "CAT"): Entry => ({ initials, score, timeMs: 60_000, catches: 0 });
const five = [900, 800, 700, 600, 500].map((s) => entry(s));
const sent: Submission = { runId: "id-1", initials: "CAT", timeMs: 60_000, catches: 0 };
const answers = (body: unknown, status = 200) => async () => Response.json(body, { status });
const offline = async () => { throw new TypeError("Failed to fetch"); };

describe("points needed for the top 5", () => {
  it.each([
    [[], 0, 0],
    [five.slice(0, 4), 1, 0],
    [five, 501, 0],
    [five, 500, 1], // a tie does not get in
    [five, 460, 41],
  ])("case %#", (scores, score, needed) => expect(pointsNeeded(scores, score)).toBe(needed));
});

describe("talking to the server", () => {
  it("reads the list", async () => {
    const fetcher = vi.fn(answers({ scores: five }));
    expect(await fetchScores("apartment-1", fetcher)).toEqual(five);
    expect(fetcher).toHaveBeenCalledWith("/api/levels/apartment-1/scores", expect.anything());
  });
  it.each([
    ["no connection", offline],
    ["an error", answers({ error: "x" }, 503)],
    ["a web page instead of data", async () => new Response("<!doctype html>")],
    ["data without scores", answers({})],
  ])("%s counts as unavailable", async (_, fetcher) => {
    expect(await fetchScores("apartment-1", fetcher)).toBeNull();
    expect(await submitRun("apartment-1", sent, fetcher)).toBe("failed");
  });
  it("tells a refused run from a failed connection, since only one is worth retrying", async () => {
    expect(await submitRun("apartment-1", sent, answers({ error: "x" }, 400))).toBe("refused");
    expect(await submitRun("apartment-1", sent, answers({ qualified: true, scores: five }))).toEqual({ qualified: true, scores: five });
  });
  it("makes run ids the server accepts, also without a secure connection", () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(newRunId()).toMatch(uuid);
    vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array) => a.fill(255) });
    expect(newRunId()).toMatch(uuid);
    vi.unstubAllGlobals();
  });
});

describe("after a run", () => {
  const run: FinishedRun = { runId: "id-1", timeMs: 60_000, catches: 0, score: 650 };
  const setup = (api: Partial<Api>) => {
    const full: Api = { fetch: vi.fn(async () => five), submit: vi.fn(async () => "failed" as const), ...api };
    return { api: full, results: new Results(full, () => {}) };
  };

  it("shows how many points were missing, and allows a restart", async () => {
    const { results } = setup({});
    await results.start({ ...run, score: 460 });
    expect(results.view).toMatchObject({ phase: "list", scores: five, message: "41 more points for the top 5" });
    expect(results.busy).toBe(false);
  });
  it("without a connection it says so, and still allows a restart", async () => {
    const { results } = setup({ fetch: async () => null });
    await results.start(run);
    expect(results.view).toMatchObject({ phase: "list", scores: null, message: "The leaderboard is unavailable" });
    expect(results.busy).toBe(false);
  });
  it("asks for initials in the top 5, and blocks a restart meanwhile", async () => {
    const scores = [entry(900), entry(650, "NEW")];
    const { results, api } = setup({ submit: vi.fn(async () => ({ qualified: true, scores })) });
    await results.start(run);
    expect(results.view.phase).toBe("entering");
    expect(results.busy).toBe(true);
    await results.save("NEW");
    expect(api.submit).toHaveBeenCalledWith({ runId: "id-1", initials: "NEW", timeMs: 60_000, catches: 0 });
    expect(results.view).toMatchObject({ phase: "list", scores, mine: 1, message: "You made the top 5!" });
    expect(results.busy).toBe(false);
  });
  it("shows the new list when someone else took the place first", async () => {
    const scores = [900, 850, 800, 700, 660].map((s) => entry(s));
    const { results } = setup({ submit: async () => ({ qualified: false, scores }) });
    await results.start(run);
    await results.save("NEW");
    expect(results.view).toMatchObject({ phase: "list", scores, mine: -1, message: "Someone just beat you to it. 11 more points for the top 5" });
  });
  it("retries a failed submission with the same run id", async () => {
    const submit = vi.fn<Api["submit"]>().mockResolvedValueOnce("failed").mockResolvedValue({ qualified: true, scores: [entry(650, "NEW")] });
    const { results } = setup({ submit });
    await results.start(run);
    await results.save("NEW");
    expect(results.view.phase).toBe("failed");
    expect(results.busy).toBe(true);
    await results.save("NEW");
    expect(submit.mock.calls.map(([s]) => s.runId)).toEqual(["id-1", "id-1"]);
    expect(results.view.phase).toBe("list");
  });
  it("sends a run once, even if Save is pressed twice", async () => {
    const submit = vi.fn(async () => ({ qualified: true, scores: [entry(650, "NEW")] }));
    const { results } = setup({ submit });
    await results.start(run);
    await Promise.all([results.save("NEW"), results.save("NEW")]);
    await results.save("NEW");
    expect(submit).toHaveBeenCalledTimes(1);
  });
  it("a refused run is not retried", async () => {
    const { results } = setup({ submit: async () => "refused" });
    await results.start(run);
    await results.save("NEW");
    expect(results.view).toMatchObject({ phase: "list", message: "The leaderboard did not accept this run" });
  });
  it("skipping shows the list", async () => {
    const { results, api } = setup({});
    await results.start(run);
    results.skip();
    expect(results.view).toMatchObject({ phase: "list", scores: five, message: "" });
    expect(api.submit).not.toHaveBeenCalled();
  });
  it("ignores an answer that arrives after a restart", async () => {
    let arrive = (_: Entry[]) => {};
    const { results } = setup({ fetch: () => new Promise((resolve) => (arrive = resolve)) });
    const waiting = results.start(run);
    expect(results.busy).toBe(false);
    results.stop();
    arrive([]);
    await waiting;
    expect(results.busy).toBe(false);
    expect(results.view.phase).toBe("loading");
  });
});
