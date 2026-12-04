#!/usr/bin/env node
/**
 * Local data runner (DATA-002): updates the lottery datasets from a machine whose IP the official CAIXA
 * source accepts, and publishes DATA FILES ONLY to `main`. Deterministic; no generative AI, no secrets.
 * See docs/ops/LOCAL_DATA_RUNNER.md.
 *
 * Usage: node scripts/ops/local-data-runner.mjs [--dry-run] [--repo <dedicated clone>] [--state-dir <dir>]
 *
 * It runs `git reset --hard origin/main` on the repository it is given, so it refuses to work on anything
 * but a dedicated clone carrying the marker file `.git/lotoatlas-runner-clone` and checked out on `main`.
 * Uses only Node built-ins, so it can run before `npm ci`.
 */

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The only files this runner may ever commit. Exact, repository-relative, forward slashes. */
export const ALLOWED_PATHS = Object.freeze(["public/data/lotofacil/results.json", "public/data/megasena/results.json", "public/data/status.json"]);
export const CLONE_MARKER = "lotoatlas-runner-clone";
export const COMMIT_MESSAGE = "data: update lottery datasets (local runner)";
export const COMMIT_IDENTITY = Object.freeze({ name: "loterias-local-runner", email: "local-runner@lotoatlas.invalid" });
export const LOG_RETENTION_DAYS = 30;

const MODALITIES = ["lotofacil", "megasena"];
const LOCK_STALE_MS = 60 * 60 * 1000;
const LOCKHASH_FILE = "lotoatlas-runner-lockfile-sha256";

/** Parses `git status --porcelain=v1 -z` output. A rename/copy entry carries its origin path in the next field. */
export function parsePorcelain(output) {
  const fields = output.split("\0");
  const entries = [];
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    if (!field) continue;
    const entry = { status: field.slice(0, 2), path: field.slice(3) };
    if (/[RC]/.test(entry.status)) entry.origPath = fields[++i] ?? "";
    entries.push(entry);
  }
  return entries;
}

/**
 * Every change must be a plain content modification of one of ALLOWED_PATHS. Anything else (a stray or
 * untracked file, a rename, a deletion, an added file, a look-alike path) is a violation. Paths are compared
 * verbatim: no normalisation, so `a/../b` never matches.
 */
export function checkPathGuard(entries) {
  const violations = entries
    .filter((e) => e.origPath !== undefined || !ALLOWED_PATHS.includes(e.path) || !/^( M|M |MM)$/.test(e.status))
    .map((e) => `${e.status} ${e.origPath === undefined ? "" : `${e.origPath} -> `}${e.path}`);
  return { ok: violations.length === 0, violations };
}

/** Calendar date in BRT (UTC-3, no DST) as YYYY-MM-DD. */
export function brtDate(date) {
  return new Date(date.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** True when some modality has no persisted successful check dated today (BRT): the once-a-day heartbeat. */
export function heartbeatDue(status, now) {
  return MODALITIES.some((m) => {
    const at = Date.parse(status?.[m]?.lastCheckedAt ?? "");
    return Number.isNaN(at) || brtDate(new Date(at)) < brtDate(now);
  });
}

/** Defence in depth: no credential should ever reach a log, whatever a child process prints. */
export function redact(text) {
  return text.replace(/(https?:\/\/)[^/\s@]+@/g, "$1***@").replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/g, "$1***");
}

export function pruneLogs(logDir, now) {
  const oldest = brtDate(new Date(now.getTime() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000));
  for (const name of readdirSync(logDir)) {
    const m = /^(\d{4}-\d{2}-\d{2})\.log$/.exec(name);
    if (m && m[1] < oldest) rmSync(path.join(logDir, name), { force: true });
  }
}

function createLogger(stateDir, now, echo) {
  const logDir = path.join(stateDir, "logs");
  mkdirSync(logDir, { recursive: true });
  pruneLogs(logDir, now);
  const file = path.join(logDir, `${brtDate(now)}.log`);
  return (message) => {
    const line = `${new Date().toISOString()} ${redact(String(message))}`;
    appendFileSync(file, `${line}\n`, "utf8");
    if (echo) console.log(line);
  };
}

function run(command, args, { cwd, env, timeoutMs = 10 * 60 * 1000 }) {
  // Asynchronous on purpose: a synchronous child would block the event loop for the whole git/npm call.
  return new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      {
        cwd,
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: 64 * 1024 * 1024,
        // Never block on a credential prompt in an unattended run: fail instead.
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never", GH_PROMPT_DISABLED: "1", ...env },
      },
      (error, stdout, stderr) => {
        const output = `${stdout ?? ""}${stderr ?? ""}`.trim();
        if (error) {
          const reason = error.killed ? "timed out" : `exit ${error.code}`;
          reject(new Error(`${path.basename(command)} ${args.join(" ")} failed (${reason})\n${output}`));
        } else resolve({ stdout, output });
      },
    );
    child.stdin?.end();
  });
}

/** The external effects other than git, replaceable in tests. */
export function defaultSteps(repo, log) {
  const npm = async (args, env) => {
    const cli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
    const [command, prefix] = existsSync(cli) ? [process.execPath, [cli]] : ["npm", []];
    try {
      log((await run(command, [...prefix, ...args], { cwd: repo, env })).output);
    } catch (error) {
      throw new Error(`npm ${args.join(" ")} failed: ${error.message}`);
    }
  };
  return {
    install: () => npm(["ci", "--no-audit", "--no-fund"]),
    update: (env) => npm(["run", "data:update"], env),
    validate: () => npm(["run", "data:validate"]),
    dispatchLedger: async () => log((await run("gh", ["workflow", "run", "ledger.yml", "--ref", "main"], { cwd: repo, timeoutMs: 60_000 })).output),
  };
}

function acquireLock(stateDir) {
  const lock = path.join(stateDir, "run.lock");
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > LOCK_STALE_MS) rmSync(lock, { force: true });
  try {
    writeFileSync(lock, `${process.pid}\n`, { flag: "wx" });
  } catch {
    return null;
  }
  return () => rmSync(lock, { force: true });
}

function latestContests(repo) {
  return Object.fromEntries(MODALITIES.map((m) => [m, JSON.parse(readFileSync(path.join(repo, "public/data", m, "results.json"), "utf8")).latestContest]));
}

/**
 * One idempotent run. Returns `{ outcome, imported }` with outcome one of
 * "stopped" | "locked" | "noop" | "dry-run" | "pushed"; throws on any failure.
 */
export async function runOnce({ repo, stateDir, dryRun = false, now = new Date(), echo = false, steps }) {
  mkdirSync(stateDir, { recursive: true });
  const log = createLogger(stateDir, now, echo);
  if (existsSync(path.join(stateDir, "STOP"))) {
    log(`STOP file present in ${stateDir}: skipping this run`);
    return { outcome: "stopped", imported: [] };
  }
  const release = acquireLock(stateDir);
  if (!release) {
    log("another run holds the lock: skipping this run");
    return { outcome: "locked", imported: [] };
  }
  try {
    return await execute({ repo: path.resolve(repo), stateDir, dryRun, now, log, steps: steps ?? defaultSteps(path.resolve(repo), log) });
  } catch (error) {
    log(`FAILED: ${error.message}`);
    throw error;
  } finally {
    release();
  }
}

async function execute({ repo, stateDir, dryRun, now, log, steps }) {
  const git = async (...args) => (await run("git", args, { cwd: repo })).stdout;
  const gitDir = path.join(repo, ".git");

  if (!existsSync(path.join(gitDir, CLONE_MARKER))) {
    throw new Error(`refusing to touch ${repo}: it is not a dedicated runner clone (missing .git/${CLONE_MARKER})`);
  }
  const branch = (await git("rev-parse", "--abbrev-ref", "HEAD")).trim();
  if (branch !== "main") throw new Error(`refusing to touch ${repo}: it is on "${branch}", not "main"`);
  log(`start (${dryRun ? "DRY RUN: no commit, no push, no ledger dispatch" : "live"}) in ${repo}`);

  // A dispatch owed from an earlier run (its push imported a contest but `gh` failed) is retried until it works,
  // even if today's update fails.
  const pendingFile = path.join(stateDir, "ledger-dispatch-pending");
  let dispatchError = null;
  const flushLedgerDispatch = async () => {
    if (dryRun || !existsSync(pendingFile)) return;
    try {
      await steps.dispatchLedger();
      rmSync(pendingFile, { force: true });
      dispatchError = null;
      log("ledger.yml dispatched");
    } catch (error) {
      dispatchError = error;
      log(`ledger dispatch failed (will be retried): ${error.message}`);
    }
  };
  const finish = (outcome, imported) => {
    if (dispatchError) throw new Error(`ledger dispatch still pending: ${dispatchError.message}`);
    log(`done: ${outcome}`);
    return { outcome, imported };
  };
  await flushLedgerDispatch();

  const syncToRemote = async () => {
    await git("fetch", "origin", "--prune");
    await git("reset", "--hard", "origin/main");
    // Only leftovers of an interrupted update (temp files); anything stray elsewhere must trip the guard.
    await git("clean", "-fdq", "--", "public/data");
    log(`synced to origin/main ${(await git("rev-parse", "--short", "HEAD")).trim()}`);
  };

  for (let attempt = 1; attempt <= 2; attempt++) {
    await syncToRemote();

    const lockHash = createHash("sha256").update(readFileSync(path.join(repo, "package-lock.json"))).digest("hex");
    const hashFile = path.join(gitDir, LOCKHASH_FILE);
    if (!existsSync(path.join(repo, "node_modules")) || !existsSync(hashFile) || readFileSync(hashFile, "utf8") !== lockHash) {
      log("dependencies missing or lockfile changed: npm ci");
      rmSync(hashFile, { force: true });
      await steps.install();
      writeFileSync(hashFile, lockHash);
    }

    const before = latestContests(repo);
    const heartbeat = heartbeatDue(JSON.parse(readFileSync(path.join(repo, "public/data/status.json"), "utf8")), now);
    log(`before: lotofacil=${before.lotofacil} megasena=${before.megasena}; daily heartbeat due: ${heartbeat}`);
    await steps.update({ ALLOW_CHECKED_ONLY_STATUS_WRITE: String(heartbeat) });
    await steps.validate();

    const entries = parsePorcelain(await git("status", "--porcelain=v1", "-z", "--untracked-files=all"));
    const guard = checkPathGuard(entries);
    if (!guard.ok) throw new Error(`path guard: nothing committed; unexpected changes:\n${guard.violations.join("\n")}`);

    const after = latestContests(repo);
    const imported = MODALITIES.filter((m) => after[m] > before[m]);
    log(`after: lotofacil=${after.lotofacil} megasena=${after.megasena}; new contests in: ${imported.join(", ") || "none"}`);

    if (entries.length === 0) {
      log("nothing changed");
      return finish("noop", []);
    }
    const files = entries.map((e) => e.path);
    if (dryRun) {
      log(`would commit "${COMMIT_MESSAGE}":\n${(await git("diff", "--stat", "--", ...files)).trimEnd()}`);
      log(`status.json diff:\n${(await git("diff", "--", "public/data/status.json")).trimEnd()}`);
      if (imported.length) log("would dispatch ledger.yml after the push");
      await git("reset", "--hard", "origin/main");
      return finish("dry-run", imported);
    }

    await git("add", "--", ...files);
    await git("-c", `user.name=${COMMIT_IDENTITY.name}`, "-c", `user.email=${COMMIT_IDENTITY.email}`, "commit", "-q", "-m", COMMIT_MESSAGE);
    // Last check on what is actually about to be published: exactly one commit, allowed files only.
    const outgoing = (await git("diff", "--name-only", "--no-renames", "origin/main", "HEAD")).split("\n").filter(Boolean);
    const ahead = (await git("rev-list", "--count", "origin/main..HEAD")).trim();
    if (ahead !== "1" || outgoing.some((f) => !ALLOWED_PATHS.includes(f))) {
      throw new Error(`path guard: refusing to push ${ahead} commit(s) touching: ${outgoing.join(", ")}`);
    }

    try {
      await git("push", "origin", "HEAD:main"); // plain push: rejected unless it is a fast-forward
    } catch (error) {
      if (attempt === 2) throw error;
      log(`push rejected, retrying once from a fresh origin/main: ${error.message}`);
      continue;
    }
    const pushed = (await git("rev-parse", "HEAD")).trim();
    log(`pushed ${pushed} (${files.join(", ")})`);
    if (imported.length) {
      writeFileSync(pendingFile, `${pushed}\n`);
      await flushLedgerDispatch();
    }
    return finish("pushed", imported);
  }
  throw new Error("unreachable");
}

export function parseArgs(argv, env = process.env) {
  const options = {
    repo: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."),
    stateDir: path.join(env.LOCALAPPDATA ?? path.join(os.homedir(), ".local", "share"), "LotoAtlasRunner"),
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dry-run") options.dryRun = true;
    else if ((argv[i] === "--repo" || argv[i] === "--state-dir") && argv[i + 1]) options[argv[i] === "--repo" ? "repo" : "stateDir"] = path.resolve(argv[++i]);
    // A mistyped flag must never silently turn a dry run into a live one.
    else throw new Error(`unknown or incomplete argument: ${argv[i]}`);
  }
  return options;
}

const samePath = (a, b) => (process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b);

if (process.argv[1] && samePath(realpathSync(process.argv[1]), realpathSync(fileURLToPath(import.meta.url)))) {
  try {
    await runOnce({ ...parseArgs(process.argv.slice(2)), echo: true });
  } catch (error) {
    console.error(redact(error.message));
    process.exitCode = 1;
  }
}
