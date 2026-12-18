/**
 * ANL-004: period selector for "Análise de resultados". A window is the last N contests of the backtest range
 * (the range is contiguous, see backtestSchemas). Pure: no I/O. The full-period statistics code is untouched; a
 * window is simply the same artifact restricted to its last N contests, then analysed by the same function.
 */
import type { BacktestFile } from "./backtestSchemas";

export type PeriodChoice = "todo" | "100" | "50";
export const PERIOD_CHOICES: PeriodChoice[] = ["todo", "100", "50"];

/** Parses the `?periodo=` value; anything invalid falls back to the full period. */
export function parsePeriodParam(value: string | null | undefined): PeriodChoice {
  return value === "100" || value === "50" ? value : "todo";
}

export const windowSize = (choice: PeriodChoice): number | null => (choice === "todo" ? null : Number(choice));

/** A window option is usable only when the modality has at least that many contests. */
export const periodAvailable = (choice: PeriodChoice, contestsCount: number): boolean => {
  const size = windowSize(choice);
  return size === null || contestsCount >= size;
};

/** The artifact restricted to its last `size` contests; the original object when `size` is null or covers everything. */
export function windowBacktest(file: BacktestFile, size: number | null): BacktestFile {
  if (size === null || size >= file.range.contestsCount) return file;
  const from = file.range.to - size + 1;
  return {
    ...file,
    rows: file.rows.filter((r) => r.contest >= from),
    range: { from, to: file.range.to, contestsCount: size },
  };
}
