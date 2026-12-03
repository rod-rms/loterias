import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const overdueAlert = require("../../scripts/data/overdue-alert.cjs");

/**
 * Who gets notified by the `data-update-failure` issue. The failure-alert step is inline github-script, so these
 * tests extract that exact script from data-update.yml and run it against a fake GitHub client: no real failing
 * run is needed.
 */

const MARKER = "<!-- data-update-mention -->";

function failureScript(): string {
  const lines = readFileSync(path.join(process.cwd(), ".github/workflows/data-update.yml"), "utf8").split(/\r?\n/);
  const step = lines.findIndex((l) => l.includes("- name: Alert on updater failure"));
  const start = lines.findIndex((l, i) => i > step && l.trim() === "script: |") + 1;
  const indent = lines[start]!.length - lines[start]!.trimStart().length;
  const body: string[] = [];
  for (const line of lines.slice(start)) {
    if (line.trim() && line.length - line.trimStart().length < indent) break;
    body.push(line.slice(indent));
  }
  return body.join("\n");
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const context = { repo: { owner: "o", repo: "r" }, serverUrl: "https://github.com", runId: 1, workflow: "Update lottery datasets", eventName: "schedule", payload: {}, sha: "abc", ref: "refs/heads/main" };

interface Options {
  openIssue?: { number: number; body: string; created_at: string };
  comments?: Array<{ body: string; created_at: string }>;
  /** Hours since the last successful check, per modality. */
  staleHours?: { lotofacil: number; megasena: number };
  statusUnreadable?: boolean;
}

type Posted = { body: string; assignees?: string[] };

async function runFailureStep(opts: Options) {
  const stale = opts.staleHours ?? { lotofacil: 30, megasena: 30 };
  const entry = (h: number) => ({ lastUpdatedAt: hoursAgo(h + 5), lastCheckedAt: hoursAgo(h) });
  const status = { lotofacil: entry(stale.lotofacil), megasena: entry(stale.megasena) };
  const create = vi.fn(async (_: Posted) => ({}));
  const createComment = vi.fn(async (_: Posted) => ({}));
  const github = {
    paginate: vi.fn(async () => opts.comments ?? []),
    rest: {
      repos: {
        getContent: vi.fn(async () => {
          if (opts.statusUnreadable) throw new Error("boom");
          return { data: { content: Buffer.from(JSON.stringify(status)).toString("base64") } };
        }),
      },
      issues: { getLabel: vi.fn(async () => ({})), createLabel: vi.fn(), listForRepo: vi.fn(async () => ({ data: opts.openIssue ? [opts.openIssue] : [] })), listComments: vi.fn(), create, createComment },
    },
  };
  const core = { warning: vi.fn() };
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  await new AsyncFunction("github", "context", "core", failureScript())(github, context, core);
  return { create, createComment, core, posted: (create.mock.calls[0] ?? createComment.mock.calls[0])![0] };
}

const openIssue = (ageHours: number, body = "A execução falhou.") => ({ number: 58, body, created_at: hoursAgo(ageHours) });

describe("data-update failure alert — who is notified", () => {
  it("assigns and mentions the owner when the issue is created", async () => {
    const { posted, create, createComment } = await runFailureStep({});
    expect(create).toHaveBeenCalledOnce();
    expect(createComment).not.toHaveBeenCalled();
    expect(posted.assignees).toEqual(["rod-rms"]);
    expect(posted.body).toContain("@rod-rms");
    expect(posted.body).toContain(MARKER);
  });

  it("mentions again when nothing succeeded for over 24 h and the issue has no mention yet", async () => {
    const { posted, createComment } = await runFailureStep({ openIssue: openIssue(30) });
    expect(createComment).toHaveBeenCalledOnce();
    expect(posted.body).toContain("@rod-rms");
    expect(posted.body).toContain(MARKER);
  });

  it("comments without a mention while the last success is within 24 h", async () => {
    const { posted } = await runFailureStep({ openIssue: openIssue(10), staleHours: { lotofacil: 23, megasena: 23 } });
    expect(posted.body).not.toContain("@rod-rms");
  });

  it("looks at the stalest modality (one modality succeeding does not hide the other)", async () => {
    const { posted } = await runFailureStep({ openIssue: openIssue(30), staleHours: { lotofacil: 0, megasena: 30 } });
    expect(posted.body).toContain("@rod-rms");
  });

  it("counts the creation mention: no second mention within 24 h of it, even with old data", async () => {
    const { posted } = await runFailureStep({ openIssue: openIssue(3, `${MARKER}\n@rod-rms`), staleHours: { lotofacil: 33, megasena: 33 } });
    expect(posted.body).not.toContain("@rod-rms");
  });

  it("repeats at most once per 24 h", async () => {
    const issue = openIssue(80, `${MARKER}\n@rod-rms`);
    const recent = await runFailureStep({ openIssue: issue, comments: [{ body: `${MARKER}\n@rod-rms`, created_at: hoursAgo(23) }, { body: "sem menção", created_at: hoursAgo(1) }] });
    expect(recent.posted.body).not.toContain("@rod-rms");
    const old = await runFailureStep({ openIssue: issue, comments: [{ body: `${MARKER}\n@rod-rms`, created_at: hoursAgo(25) }] });
    expect(old.posted.body).toContain("@rod-rms");
  });

  it("still posts the failure comment when status.json cannot be read", async () => {
    const { posted, core } = await runFailureStep({ openIssue: openIssue(30), statusUnreadable: true });
    expect(posted.body).toContain("falhou");
    expect(posted.body).not.toContain("@rod-rms");
    expect(core.warning).toHaveBeenCalledOnce();
  });
});

describe("overdue alert — who is notified", () => {
  const entries = [{ modality: "lotofacil", officialLatest: 1, nextDrawDateBr: "01/01/2026", deadlineIso: "2026-01-02T17:00:00.000Z" }];
  const run = async (openIssues: unknown[]) => {
    const create = vi.fn(async (_: Posted) => ({}));
    const createComment = vi.fn(async (_: Posted) => ({}));
    const github = { rest: { issues: { getLabel: vi.fn(async () => ({})), listForRepo: vi.fn(async () => ({ data: openIssues })), listComments: vi.fn(async () => ({ data: [] })), create, createComment } } };
    await overdueAlert({ github, context, entries });
    return { create, createComment };
  };

  it("assigns and mentions the owner only when it creates the issue", async () => {
    const created = (await run([])).create.mock.calls[0]![0];
    expect(created.assignees).toEqual(["rod-rms"]);
    expect(created.body).toContain("@rod-rms");
    expect(created.body).toContain(MARKER);

    const commented = (await run([openIssue(40)])).createComment.mock.calls[0]![0];
    expect(commented.body).not.toContain("@rod-rms");
  });
});
