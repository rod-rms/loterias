// Types for the plain-Node local data runner, so tests can import it under the strict TypeScript build.
export declare const ALLOWED_PATHS: readonly string[];
export declare const CLONE_MARKER: string;
export declare const COMMIT_MESSAGE: string;
export declare const COMMIT_IDENTITY: Readonly<{ name: string; email: string }>;
export declare const LOG_RETENTION_DAYS: number;

export interface PorcelainEntry {
  status: string;
  path: string;
  origPath?: string;
}

export interface RunnerSteps {
  install(): void | Promise<void>;
  update(env: { ALLOW_CHECKED_ONLY_STATUS_WRITE: string }): void | Promise<void>;
  validate(): void | Promise<void>;
  dispatchLedger(): void | Promise<void>;
}

export interface RunnerOptions {
  repo: string;
  stateDir: string;
  dryRun?: boolean;
  now?: Date;
  echo?: boolean;
  steps?: RunnerSteps;
}

export declare function parsePorcelain(output: string): PorcelainEntry[];
export declare function checkPathGuard(entries: PorcelainEntry[]): { ok: boolean; violations: string[] };
export declare function brtDate(date: Date): string;
export declare function heartbeatDue(status: unknown, now: Date): boolean;
export declare function redact(text: string): string;
export declare function pruneLogs(logDir: string, now: Date): void;
export declare function parseArgs(argv: string[], env?: Record<string, string | undefined>): { repo: string; stateDir: string; dryRun: boolean };
export declare function runOnce(options: RunnerOptions): Promise<{ outcome: "stopped" | "locked" | "noop" | "dry-run" | "pushed"; imported: string[] }>;
