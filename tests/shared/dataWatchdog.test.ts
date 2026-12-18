import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const watchdog = require("../../scripts/data/watchdog.cjs");
const { evaluate, expectedDrawSince, STALE_AFTER_MS } = watchdog;

/**
 * DATA-003 option C: the watchdog reads the published status.json and alerts after 30 h without a fresh
 * lastCheckedAt, only when a draw was expected since (Lotofácil Mon-Sat, Mega-Sena Tue/Thu/Sat, BRT).
 * Dates: 2026-12-16 Wed, 17 Thu, 19 Sat, 20 Sun, 21 Mon, 22 Tue.
 */

const H = 3600_000;
const iso = (s: string) => Date.parse(s);
const context = { repo: { owner: "o", repo: "r" }, serverUrl: "https://github.com", runId: 7 };

function statusOf(lotofacil: string, megasena: string = lotofacil) {
  return { lotofacil: { lastCheckedAt: lotofacil }, megasena: { lastCheckedAt: megasena } };
}

type Issue = { number: number; body?: string; created_at?: string };
function makeGithub(opts: { status: unknown | string; own?: Issue[]; updater?: Issue[]; comments?: Record<number, Array<{ body: string; created_at: string }>> }) {
  const raw = typeof opts.status === "string" ? opts.status : JSON.stringify(opts.status);
  const issues = {
    getLabel: vi.fn(async () => ({})),
    createLabel: vi.fn(async () => ({})),
    listForRepo: vi.fn(async ({ labels }: { labels: string }) => ({ data: labels === "data-watchdog" ? (opts.own ?? []) : (opts.updater ?? []) })),
    listComments: vi.fn(async ({ issue_number }: { issue_number: number }) => ({ data: opts.comments?.[issue_number] ?? [] })),
    createComment: vi.fn(async (..._a: unknown[]) => ({})),
    create: vi.fn(async (..._a: unknown[]) => ({})),
    update: vi.fn(async (..._a: unknown[]) => ({})),
  };
  const github = { rest: { issues, repos: { getContent: vi.fn(async () => ({ data: { content: Buffer.from(raw).toString("base64") } })) } } };
  return { issues, github };
}
const writes = (i: ReturnType<typeof makeGithub>["issues"]) => [i.createLabel, i.createComment, i.create, i.update].map((f) => f.mock.calls.length);

describe("draw calendar", () => {
  it("Sunday has no draw: nothing is expected across a normal Sunday", () => {
    const last = iso("2026-12-20T02:30:00Z"); // Sat 23:30 BRT, after Saturday's draw
    const now = iso("2026-12-21T09:00:00Z"); // Mon 06:00 BRT (30.5 h later)
    expect(expectedDrawSince("lotofacil", last, now)).toBeNull();
    expect(expectedDrawSince("megasena", last, now)).toBeNull();
  });
  it("Lotofácil draws Mon-Sat; Mega-Sena only Tue/Thu/Sat", () => {
    const last = iso("2026-12-20T10:00:00Z"); // Sun 07:00 BRT
    const now = iso("2026-12-22T01:00:00Z"); // Mon 22:00 BRT
    expect(expectedDrawSince("lotofacil", last, now)).toBe(iso("2026-12-22T01:00:00Z"));
    expect(expectedDrawSince("megasena", last, now)).toBeNull(); // Monday is not a Mega-Sena day
  });
  it("a draw after the last check counts; one before it does not", () => {
    const now = iso("2026-12-19T12:00:00Z"); // Sat noon
    expect(expectedDrawSince("megasena", iso("2026-12-17T10:00:00Z"), now)).toBe(iso("2026-12-18T01:00:00Z")); // Thu evening
    expect(expectedDrawSince("megasena", iso("2026-12-18T05:00:00Z"), now)).toBeNull();
  });
});

describe("evaluate", () => {
  it("is fresh up to and including exactly 30 h", () => {
    const last = "2026-12-16T10:00:00Z";
    const e = evaluate(statusOf(last), iso(last) + STALE_AFTER_MS);
    expect(e.stale).toHaveLength(0);
    expect(e.modalities.every((m: { verdict: string }) => m.verdict === "fresh")).toBe(true);
  });
  it("is stale beyond 30 h when a draw happened since", () => {
    const e = evaluate(statusOf("2026-12-16T10:00:00Z"), iso("2026-12-18T18:00:00Z"));
    expect(e.stale.map((m: { modality: string }) => m.modality)).toEqual(["lotofacil", "megasena"]);
  });
  it("is quiet (no alert) on a normal Sunday even beyond 30 h", () => {
    const e = evaluate(statusOf("2026-12-20T02:30:00Z"), iso("2026-12-21T09:00:00Z"));
    expect(e.stale).toHaveLength(0);
    expect(e.modalities.map((m: { verdict: string }) => m.verdict)).toEqual(["quiet-no-draw", "quiet-no-draw"]);
  });
  it("judges each modality by its own calendar", () => {
    const e = evaluate(statusOf("2026-12-20T10:00:00Z"), iso("2026-12-22T01:00:00Z"));
    expect(e.stale.map((m: { modality: string }) => m.modality)).toEqual(["lotofacil"]);
  });
  it("reports unreadable timestamps instead of throwing", () => {
    const e = evaluate({ lotofacil: { lastCheckedAt: "lixo" }, megasena: {} }, Date.now());
    expect(e.unreadable).toHaveLength(2);
  });
});

describe("watchdog actions", () => {
  const STALE_NOW = new Date("2026-12-18T18:00:00Z");
  const staleStatus = statusOf("2026-12-16T10:00:00Z");

  it("fresh data: no issue, no write", async () => {
    const { github, issues } = makeGithub({ status: statusOf("2026-12-18T10:00:00Z") });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("none-fresh");
    expect(writes(issues)).toEqual([0, 0, 0, 0]);
  });

  it("stale and no issue: creates its own labelled issue, assigned and mentioning rod-rms, text without a cause claim", async () => {
    const { github, issues } = makeGithub({ status: staleStatus });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("created");
    const arg = issues.create.mock.calls[0][0] as { labels: string[]; assignees: string[]; body: string; title: string };
    expect(arg.labels).toEqual(["data-watchdog"]);
    expect(arg.assignees).toEqual(["rod-rms"]);
    expect(arg.body).toContain("@rod-rms");
    expect(arg.body).toContain("data-watchdog-mention");
    expect(arg.body).toContain("não diz o motivo");
    expect(arg.body).toContain("Lotofácil seg–sáb, Mega-Sena ter/qui/sáb");
  });

  it("dry run: same verdict but writes nothing", async () => {
    const { github, issues } = makeGithub({ status: staleStatus });
    const r = await watchdog({ github, context, now: STALE_NOW, dryRun: true });
    expect(r.action).toBe("would-created");
    expect(r.dryRun).toBe(true);
    expect(writes(issues)).toEqual([0, 0, 0, 0]);
  });

  it("own issue open, mentioned 5 h ago: stays quiet", async () => {
    const mentioned = { number: 90, body: `<!-- data-watchdog-mention -->`, created_at: new Date(STALE_NOW.getTime() - 5 * H).toISOString() };
    const { github, issues } = makeGithub({ status: staleStatus, own: [mentioned] });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("skipped-recent-mention");
    expect(writes(issues)).toEqual([0, 0, 0, 0]);
  });

  it("own issue open, last mention 25 h ago: comments with a new mention", async () => {
    const old = { number: 90, body: `<!-- data-watchdog-mention -->`, created_at: new Date(STALE_NOW.getTime() - 25 * H).toISOString() };
    const { github, issues } = makeGithub({ status: staleStatus, own: [old] });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("commented");
    expect(issues.createComment.mock.calls[0][0]).toMatchObject({ issue_number: 90 });
    expect((issues.createComment.mock.calls[0][0] as { body: string }).body).toContain("@rod-rms");
    expect(issues.create).not.toHaveBeenCalled();
  });

  it("recovered: comments and closes only its own issue", async () => {
    const { github, issues } = makeGithub({ status: statusOf("2026-12-18T10:00:00Z"), own: [{ number: 90 }] });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("recovered");
    expect(issues.createComment.mock.calls[0][0]).toMatchObject({ issue_number: 90 });
    expect((issues.createComment.mock.calls[0][0] as { body: string }).body).toContain("Recuperado");
    expect(issues.update.mock.calls[0][0]).toMatchObject({ issue_number: 90, state: "closed" });
  });

  it("a recent updater mention (data-update-failure, e.g. #58) means no second ping, and that issue is never written", async () => {
    const updater = { number: 58, body: "x", created_at: "2026-11-28T12:12:09Z" };
    const comments = { 58: [{ body: "<!-- data-update-mention -->\n@rod-rms", created_at: new Date(STALE_NOW.getTime() - 10 * H).toISOString() }] };
    const { github, issues } = makeGithub({ status: staleStatus, updater: [updater], comments });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("skipped-updater-mentioned");
    expect(writes(issues)).toEqual([0, 0, 0, 0]);
  });

  it("an old updater mention does not block the watchdog, and #58 is still never commented on or closed", async () => {
    const updater = { number: 58, body: "<!-- data-update-mention -->", created_at: "2026-11-28T12:12:09Z" };
    const { github, issues } = makeGithub({ status: staleStatus, updater: [updater] });
    const r = await watchdog({ github, context, now: STALE_NOW });
    expect(r.action).toBe("created");
    expect(issues.createComment).not.toHaveBeenCalled();
    expect(issues.update).not.toHaveBeenCalled();
  });

  it("normal Sunday beyond 30 h: no alert", async () => {
    const { github, issues } = makeGithub({ status: statusOf("2026-12-20T02:30:00Z") });
    const r = await watchdog({ github, context, now: new Date("2026-12-21T09:00:00Z") });
    expect(r.action).toBe("none-quiet");
    expect(writes(issues)).toEqual([0, 0, 0, 0]);
  });

  it("unreadable status: reports it and writes nothing", async () => {
    const bad = makeGithub({ status: "not json" });
    expect((await watchdog({ github: bad.github, context, now: STALE_NOW })).action).toBe("unreadable");
    const noDate = makeGithub({ status: { lotofacil: {}, megasena: {} } });
    expect((await watchdog({ github: noDate.github, context, now: STALE_NOW })).action).toBe("unreadable");
    expect(writes(bad.issues)).toEqual([0, 0, 0, 0]);
    expect(writes(noDate.issues)).toEqual([0, 0, 0, 0]);
  });
});
