// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ALLOWED_PATHS,
  CLONE_MARKER,
  COMMIT_IDENTITY,
  COMMIT_MESSAGE,
  brtDate,
  checkPathGuard,
  heartbeatDue,
  parseArgs,
  parsePorcelain,
  pruneLogs,
  redact,
  runOnce,
  type RunnerSteps,
} from "../../scripts/ops/local-data-runner.mjs";

const guard = (z: string) => checkPathGuard(parsePorcelain(z));

describe("local runner — path guard", () => {
  it("allows plain modifications of exactly the three data files", () => {
    expect(ALLOWED_PATHS).toEqual(["public/data/lotofacil/results.json", "public/data/megasena/results.json", "public/data/status.json"]);
    expect(guard(ALLOWED_PATHS.map((p) => ` M ${p}\0`).join("")).ok).toBe(true);
    expect(guard("").ok).toBe(true);
  });

  it("rejects a stray file, even next to allowed changes", () => {
    for (const stray of ["?? public/data/status.json.tmp-123", "?? notes.txt", " M src/main.tsx", " M public/data/ledger/lotofacil/entries-2026-12.json", " M package-lock.json"]) {
      const result = guard(` M public/data/status.json\0${stray}\0`);
      expect(result.ok, stray).toBe(false);
      expect(result.violations).toEqual([stray]);
    }
  });

  it("rejects a rename, in either direction, and reads its two paths", () => {
    expect(guard("R  public/data/status.json\0public/data/old-status.json\0").ok).toBe(false);
    expect(guard("R  public/data/renamed.json\0public/data/status.json\0").violations).toEqual(["R  public/data/status.json -> public/data/renamed.json"]);
    expect(parsePorcelain("R  b\0a\0 M c\0")).toEqual([{ status: "R ", path: "b", origPath: "a" }, { status: " M", path: "c" }]);
  });

  it("rejects deletion, addition, untracked or conflicted states of an allowed file", () => {
    for (const status of [" D", "D ", "A ", "??", "UU"]) expect(guard(`${status} public/data/status.json\0`).ok, status).toBe(false);
  });

  it("rejects path-traversal-looking and look-alike paths", () => {
    for (const p of [
      "public/data/../data/status.json",
      "public/data/lotofacil/../../../.github/workflows/data-update.yml",
      "../public/data/status.json",
      "/public/data/status.json",
      "public\\data\\status.json",
      "public/data/status.json ",
      "public/data/Status.json",
    ]) {
      expect(guard(` M ${p}\0`).ok, p).toBe(false);
    }
  });
});

describe("local runner — small rules", () => {
  const at = (iso: string) => ({ lotofacil: { lastCheckedAt: iso }, megasena: { lastCheckedAt: iso } });

  it("heartbeat is due only when no check was persisted today (BRT)", () => {
    const now = new Date("2026-12-04T10:00:00Z"); // 07:00 BRT
    expect(heartbeatDue(at("2026-12-04T03:00:00Z"), now)).toBe(false); // 00:00 BRT today
    expect(heartbeatDue(at("2026-12-04T02:59:00Z"), now)).toBe(true); // 23:59 BRT yesterday
    expect(heartbeatDue({ ...at("2026-12-04T09:00:00Z"), megasena: { lastCheckedAt: "2026-12-02T09:00:00Z" } }, now)).toBe(true);
    expect(heartbeatDue({}, now)).toBe(true);
    expect(brtDate(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31");
  });

  it("redacts credentials", () => {
    expect(redact("https://user:secret@github.com/x ghp_abc123 github_pat_XY_z")).toBe("https://***@github.com/x ghp_*** github_pat_***");
  });

  it("refuses unknown or incomplete arguments, so a typo cannot become a live run", () => {
    expect(parseArgs(["--dry-run"], {}).dryRun).toBe(true);
    expect(() => parseArgs(["--dryrun"], {})).toThrow(/unknown/);
    expect(() => parseArgs(["--repo"], {})).toThrow(/incomplete/);
  });

  it("keeps 30 days of logs", () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "runner-logs-"));
    for (const name of ["2026-11-03.log", "2026-11-04.log", "2026-12-04.log", "keep.txt"]) writeFileSync(path.join(dir, name), "x");
    pruneLogs(dir, new Date("2026-12-04T12:00:00Z"));
    expect(readdirSync(dir).sort()).toEqual(["2026-11-04.log", "2026-12-04.log", "keep.txt"]);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("local runner — runs against a throwaway origin and clone", { timeout: 60_000 }, () => {
  const roots: string[] = [];
  afterEach(() => roots.splice(0).forEach((r) => rmSync(r, { recursive: true, force: true, maxRetries: 3 })));

  const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  const write = (repo: string, file: string, value: unknown) => {
    mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    writeFileSync(path.join(repo, file), `${JSON.stringify(value)}\n`);
  };
  const configure = (repo: string) => {
    git(repo, "config", "user.name", "someone");
    git(repo, "config", "user.email", "someone@example.invalid");
    git(repo, "config", "core.autocrlf", "false");
  };

  function setup({ marker = true } = {}) {
    const root = mkdtempSync(path.join(os.tmpdir(), "runner-"));
    roots.push(root);
    const origin = path.join(root, "origin.git");
    const seed = path.join(root, "seed");
    const clone = path.join(root, "clone");
    git(root, "init", "-q", "--bare", "-b", "main", origin);
    git(root, "init", "-q", "-b", "main", seed);
    configure(seed);
    write(seed, "public/data/lotofacil/results.json", { latestContest: 10 });
    write(seed, "public/data/megasena/results.json", { latestContest: 20 });
    write(seed, "public/data/status.json", { lotofacil: { lastCheckedAt: "2026-12-01T00:00:00Z" }, megasena: { lastCheckedAt: "2026-12-01T00:00:00Z" } });
    write(seed, "package-lock.json", {});
    writeFileSync(path.join(seed, ".gitignore"), "node_modules/\n");
    git(seed, "add", ".");
    git(seed, "commit", "-q", "-m", "seed");
    git(seed, "remote", "add", "origin", origin);
    git(seed, "push", "-q", "origin", "main");
    git(root, "clone", "-q", origin, clone);
    configure(clone);
    if (marker) writeFileSync(path.join(clone, ".git", CLONE_MARKER), "");
    const stateDir = path.join(root, "state");
    const steps = (update: () => void = () => write(clone, "public/data/lotofacil/results.json", { latestContest: 11 })) => ({
      install: vi.fn(() => {
        mkdirSync(path.join(clone, "node_modules"), { recursive: true });
      }),
      update: vi.fn<RunnerSteps["update"]>(() => update()),
      validate: vi.fn(),
      dispatchLedger: vi.fn(),
    });
    const originHead = () => git(origin, "rev-parse", "main");
    const advanceOrigin = (file: string) => {
      git(seed, "pull", "-q", "origin", "main");
      write(seed, file, { at: Math.random() });
      git(seed, "add", ".");
      git(seed, "commit", "-q", "-m", "someone else");
      git(seed, "push", "-q", "origin", "main");
    };
    return { root, origin, seed, clone, stateDir, steps, originHead, advanceOrigin };
  }

  it("commits only the changed data file with its own identity, pushes, and dispatches the ledger", async () => {
    const t = setup();
    const s = t.steps();
    expect(await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).toEqual({ outcome: "pushed", imported: ["lotofacil"] });
    expect(git(t.origin, "log", "-1", "--format=%an|%ae|%s", "main")).toBe(`${COMMIT_IDENTITY.name}|${COMMIT_IDENTITY.email}|${COMMIT_MESSAGE}`);
    expect(git(t.origin, "diff", "--name-only", "main~1", "main")).toBe("public/data/lotofacil/results.json");
    expect(s.dispatchLedger).toHaveBeenCalledOnce();
    expect(s.update).toHaveBeenCalledWith({ ALLOW_CHECKED_ONLY_STATUS_WRITE: "true" });
    expect(readFileSync(path.join(t.stateDir, "logs", `${brtDate(new Date())}.log`), "utf8")).toContain("done: pushed");
  });

  it("dry run: no commit, no push, no dispatch, clone left clean", async () => {
    const t = setup();
    const s = t.steps();
    const head = t.originHead();
    expect((await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s, dryRun: true })).outcome).toBe("dry-run");
    expect(t.originHead()).toBe(head);
    expect(git(t.clone, "rev-parse", "HEAD")).toBe(head);
    expect(git(t.clone, "status", "--porcelain")).toBe("");
    expect(s.dispatchLedger).not.toHaveBeenCalled();
  });

  it("is a no-op when nothing changed, and installs dependencies only when the lockfile changes", async () => {
    const t = setup();
    const s = t.steps(() => {});
    const head = t.originHead();
    expect((await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).outcome).toBe("noop");
    await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s });
    expect(s.install).toHaveBeenCalledTimes(1);
    expect(t.originHead()).toBe(head);
    t.advanceOrigin("package-lock.json");
    await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s });
    expect(s.install).toHaveBeenCalledTimes(2);
  });

  it("publishes a heartbeat-only status change without dispatching the ledger", async () => {
    const t = setup();
    const s = t.steps(() => write(t.clone, "public/data/status.json", { lotofacil: { lastCheckedAt: new Date().toISOString() } }));
    expect(await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).toEqual({ outcome: "pushed", imported: [] });
    expect(s.dispatchLedger).not.toHaveBeenCalled();
  });

  it("aborts without committing when anything outside the allowed files changed", async () => {
    const t = setup();
    const head = t.originHead();
    const s = t.steps(() => {
      write(t.clone, "public/data/lotofacil/results.json", { latestContest: 11 });
      write(t.clone, "stray.txt", {});
    });
    await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).rejects.toThrow(/path guard[\s\S]*stray\.txt/);
    expect(t.originHead()).toBe(head);
    expect(git(t.clone, "rev-parse", "HEAD")).toBe(head);
  });

  it("publishes nothing when the update or the validation fails", async () => {
    for (const failing of ["update", "validate"] as const) {
      const t = setup();
      const s = t.steps();
      s[failing].mockImplementation(() => {
        throw new Error(`${failing} broke`);
      });
      const head = t.originHead();
      await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).rejects.toThrow(`${failing} broke`);
      expect(t.originHead()).toBe(head);
    }
  });

  it("when main moved, starts again once from the new tip (no force)", async () => {
    const t = setup();
    let calls = 0;
    const s = t.steps(() => {
      if (++calls === 1) t.advanceOrigin("other.json");
      write(t.clone, "public/data/lotofacil/results.json", { latestContest: 11 });
    });
    expect((await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).outcome).toBe("pushed");
    expect(calls).toBe(2);
    expect(git(t.origin, "log", "--format=%s", "main").split("\n")).toEqual([COMMIT_MESSAGE, "someone else", "seed"]);
  });

  it("gives up after the second rejected push", async () => {
    const t = setup();
    const s = t.steps(() => {
      t.advanceOrigin("other.json");
      write(t.clone, "public/data/lotofacil/results.json", { latestContest: 11 });
    });
    await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).rejects.toThrow(/push/);
    expect(s.update).toHaveBeenCalledTimes(2);
    expect(git(t.origin, "log", "-1", "--format=%s", "main")).toBe("someone else");
    expect(s.dispatchLedger).not.toHaveBeenCalled();
  });

  it("retries a failed ledger dispatch on the next run", async () => {
    const t = setup();
    const s = t.steps();
    s.dispatchLedger.mockImplementationOnce(() => {
      throw new Error("gh down");
    });
    await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).rejects.toThrow(/dispatch still pending/);
    const next = t.steps(() => {});
    expect((await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: next })).outcome).toBe("noop");
    expect(next.dispatchLedger).toHaveBeenCalledOnce();
    await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: next });
    expect(next.dispatchLedger).toHaveBeenCalledOnce();
  });

  it("refuses a repository without the dedicated-clone marker, leaving local work intact", async () => {
    const t = setup({ marker: false });
    writeFileSync(path.join(t.clone, "package-lock.json"), "uncommitted work");
    const s = t.steps();
    await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).rejects.toThrow(/not a dedicated runner clone/);
    expect(readFileSync(path.join(t.clone, "package-lock.json"), "utf8")).toBe("uncommitted work");
    expect(s.update).not.toHaveBeenCalled();
  });

  it("refuses a clone that is not on main", async () => {
    const t = setup();
    git(t.clone, "switch", "-q", "-c", "feature");
    await expect(runOnce({ repo: t.clone, stateDir: t.stateDir, steps: t.steps() })).rejects.toThrow(/not "main"/);
  });

  it("the STOP file skips the run and logs it", async () => {
    const t = setup();
    mkdirSync(t.stateDir, { recursive: true });
    writeFileSync(path.join(t.stateDir, "STOP"), "");
    const s = t.steps();
    expect((await runOnce({ repo: t.clone, stateDir: t.stateDir, steps: s })).outcome).toBe("stopped");
    expect(s.update).not.toHaveBeenCalled();
    expect(existsSync(path.join(t.stateDir, "run.lock"))).toBe(false);
  });
});
