import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnalisePage } from "../../src/app/pages/AnalisePage";
import { analyzeBacktest } from "../../src/shared/lib/backtestAnalysis";
import { backtestFileSchema, type BacktestFile } from "../../src/shared/lib/backtestSchemas";
import { parsePeriodParam, periodAvailable, windowBacktest } from "../../src/shared/lib/backtestWindow";
import type { Modality } from "../../src/shared/types";

const IDS: Record<Modality, string[]> = {
  lotofacil: ["lotofacil.max_coverage_11", "lotofacil.max_coverage_12", "lotofacil.max_diversification", "lotofacil.rms_v2", "lotofacil.uniform_random"],
  megasena: ["megasena.max_diversification", "megasena.max_f4", "megasena.max_f5", "megasena.rolling_20_v2", "megasena.uniform_random"],
};

/** Deterministic artifact: in contest c every ticket of every strategy has `pattern(c)` hits, so windows are hand-checkable. */
function makeFile(modality: Modality, from: number, n: number, pattern: (c: number) => number): BacktestFile {
  const rows: BacktestFile["rows"] = [];
  for (let c = from; c < from + n; c += 1) {
    for (const id of IDS[modality]) {
      const hits = Array.from({ length: 6 }, () => pattern(c));
      rows.push({ contest: c, strategyId: id, hitsPerTicket: hits, bestHits: Math.max(...hits) });
    }
  }
  return backtestFileSchema.parse({
    backtestSchemaVersion: 1,
    modality,
    runId: `bt-${modality}-${from}-${from + n - 1}-abcdef012345`,
    codeCommit: "deadbeef",
    generatedAt: "2026-11-12T12:00:00.000Z",
    parameters: { ticketsPerStrategy: 6, inputMode: "quantity", qualityPreset: "balanced", seedTemplate: "backtest:{modality}:{contest}:{strategyId}:{strategyVersion}" },
    strategies: IDS[modality].map((id) => ({ id, strategyVersion: "1.0.0", algorithmVersion: "x" })),
    range: { from, to: from + n - 1, contestsCount: n },
    datasetSha256: "a".repeat(64),
    rows,
    caveats: ["aviso de teste"],
  });
}

// Lotofácil: hits cycle 9..13 by contest number. Contests 51..170 (120 contests); last 50 = 121..170, last 100 = 71..170.
const lfPattern = (c: number) => 9 + (c % 5);

describe("windowBacktest (hand-checked)", () => {
  const file = makeFile("lotofacil", 51, 120, lfPattern);

  it("keeps the last N contests, with a consistent range", () => {
    const w = windowBacktest(file, 50);
    expect(w.range).toEqual({ from: 121, to: 170, contestsCount: 50 });
    expect(new Set(w.rows.map((r) => r.contest)).size).toBe(50);
    expect(Math.min(...w.rows.map((r) => r.contest))).toBe(121);
    expect(w.rows.length).toBe(50 * 5);
    expect(() => backtestFileSchema.parse(w)).not.toThrow();
  });

  it("returns the very same artifact for the full period (or a window that covers everything)", () => {
    expect(windowBacktest(file, null)).toBe(file);
    expect(windowBacktest(file, 120)).toBe(file);
    expect(windowBacktest(file, 500)).toBe(file);
  });

  it("last 50: counts, means and prize counts match hand calculation", () => {
    // 121..170 holds each residue of c % 5 exactly 10 times: hits 9,10,11,12,13 each in 10 contests.
    const s = analyzeBacktest(windowBacktest(file, 50)).strategies.find((x) => x.strategyId === "lotofacil.rms_v2")!;
    expect(s.nContests).toBe(50);
    expect(s.nTickets).toBe(300);
    expect(s.meanHits.mean).toBeCloseTo(11, 10);
    expect(s.prize.levels).toEqual([11, 12, 13, 14, 15]);
    expect(s.prize.observed).toEqual([60, 60, 60, 0, 0]);
    expect(s.prize.total).toBe(180);
    expect(s.prize.per100).toBeCloseTo(60, 10);
    expect(s.spread).toEqual({ worst: 11, mean: 11, best: 11 });
  });

  it("last 100: 71..170 holds each residue 20 times", () => {
    const s = analyzeBacktest(windowBacktest(file, 100)).strategies.find((x) => x.strategyId === "lotofacil.rms_v2")!;
    expect(s.nContests).toBe(100);
    expect(s.nTickets).toBe(600);
    expect(s.prize.observed).toEqual([120, 120, 120, 0, 0]);
  });

  it("Mega-Sena: windows use the same rule (hits cycle 0..5)", () => {
    const mega = makeFile("megasena", 101, 135, (c) => c % 6);
    const w = windowBacktest(mega, 50);
    expect(w.range).toEqual({ from: 186, to: 235, contestsCount: 50 });
    const s = analyzeBacktest(w).strategies.find((x) => x.strategyId === "megasena.rolling_20_v2")!;
    // 186..235 = 50 contests; c % 6 occurrences: 186 % 6 = 0 -> residues 0..1 appear 9 times, 2..5 appear 8 times... (8*6 = 48, +2)
    const counts = [0, 0, 0, 0, 0, 0];
    for (let c = 186; c <= 235; c += 1) counts[c % 6]! += 1;
    expect(s.prize.levels).toEqual([4, 5, 6]);
    expect(s.prize.observed).toEqual([counts[4]! * 6, counts[5]! * 6, 0]);
    expect(s.nTickets).toBe(300);
  });

  it("parses the URL value and reports availability", () => {
    expect(parsePeriodParam("50")).toBe("50");
    expect(parsePeriodParam("100")).toBe("100");
    expect(parsePeriodParam("todo")).toBe("todo");
    expect(parsePeriodParam("abc")).toBe("todo");
    expect(parsePeriodParam(null)).toBe("todo");
    expect(periodAvailable("100", 99)).toBe(false);
    expect(periodAvailable("100", 100)).toBe(true);
    expect(periodAvailable("50", 49)).toBe(false);
    expect(periodAvailable("todo", 1)).toBe(true);
  });
});

const realFetch = globalThis.fetch;
function serve(files: Partial<Record<Modality, unknown>>) {
  globalThis.fetch = vi.fn(async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input);
    const ds = /data\/(lotofacil|megasena)\/results\.json/.exec(url)?.[1];
    if (ds) return new Response(readFileSync(path.join(process.cwd(), `public/data/${ds}/results.json`), "utf8"), { status: 200 });
    const m = /backtest\/(\w+)\/backtest\.json/.exec(url)?.[1] as Modality | undefined;
    if (m && files[m] !== undefined) return new Response(JSON.stringify(files[m]), { status: 200 });
    return new Response("nf", { status: 404 });
  }) as unknown as typeof fetch;
}

function Where() {
  const loc = useLocation();
  return <output data-testid="where">{loc.pathname + loc.search}</output>;
}
const renderAt = (entry: string, modality: Modality = "lotofacil") =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AnalisePage modality={modality} />
      <Where />
    </MemoryRouter>,
  );

const BADGES = /Igual ao acaso|Acima do acaso|Abaixo do acaso/;
const FILE120 = makeFile("lotofacil", 51, 120, lfPattern);

beforeEach(() => serve({ lotofacil: FILE120, megasena: makeFile("megasena", 101, 135, (c) => c % 3) }));
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("AnalisePage — period selector (ANL-004)", () => {
  it("default view: full period, badges and ranges present, no short-period notice", async () => {
    renderAt("/lotofacil/analise");
    await screen.findByTestId("main-view");
    expect(screen.getByRole("radio", { name: "Todo o período" })).toBeChecked();
    expect(screen.queryByTestId("short-period-notice")).toBeNull();
    expect(screen.getAllByText(BADGES).length).toBeGreaterThan(0);
    expect(screen.getByTestId("chance-row")).toHaveTextContent(/\d+–\d+/);
    expect(screen.getByTestId("period-caption")).toHaveTextContent("n = 120 sorteios");
  });

  it("last 50: no band, no badges, no ranges, fixed notice, n and the random reference shown", async () => {
    const user = userEvent.setup();
    renderAt("/lotofacil/analise");
    await screen.findByTestId("main-view");
    await user.click(screen.getByRole("radio", { name: "Últimos 50 sorteios" }));
    await waitFor(() => expect(screen.getByTestId("short-period-notice")).toBeInTheDocument());
    expect(screen.getByTestId("short-period-notice")).toHaveTextContent(
      "Em períodos curtos o acaso varia muito: diferenças entre estratégias aqui costumam ser só sorte. Para ver a variação normal do acaso, use 'Todo o período'.",
    );
    expect(screen.queryByText(BADGES)).toBeNull();
    expect(screen.getByTestId("chance-row")).not.toHaveTextContent(/\d+–\d+/);
    expect(screen.getByTestId("chance-row")).toHaveTextContent("Ao acaso: esperado");
    expect(within(screen.getByTestId("chart-premios")).queryByText(/acima|abaixo/)).toBeNull();
    expect(screen.getByTestId("period-caption")).toHaveTextContent("n = 50 sorteios");
    // the random reference line is still described and the observed mean of the window is shown (= 11,000)
    expect(screen.getByTestId("chart-media")).toHaveTextContent("Linha verde: acaso (9,000), em 50 sorteios");
    expect(screen.getByTestId("chart-media")).not.toHaveTextContent("Faixa verde");
    expect(within(screen.getByTestId("chart-media")).getAllByText("11,000").length).toBe(5);
    expect(screen.getByTestId("where")).toHaveTextContent("?periodo=50");
    // never ranks or points at a leader
    expect(document.body.textContent).not.toMatch(/melhor estrat|ranking|líder|sorte grande/i);
  });

  it("'Resposta curta' stays about the full period and the technical section says it is always full", async () => {
    const user = userEvent.setup();
    renderAt("/lotofacil/analise?periodo=50");
    await screen.findByTestId("main-view");
    expect(screen.getByTestId("short-answer")).toHaveTextContent("Em 120 sorteios passados");
    await user.click(screen.getByRole("button", { name: /Detalhes técnicos/ }));
    expect(screen.getByTestId("technical-details")).toHaveTextContent("sempre o período completo");
    expect(screen.getByTestId("technical-details")).toHaveTextContent("n = 120 concursos");
  });

  it("URL round trip: ?periodo=50 selects it, switching back clears the parameter, invalid falls back to full", async () => {
    const user = userEvent.setup();
    const first = renderAt("/lotofacil/analise?periodo=50");
    await screen.findByTestId("main-view");
    expect(screen.getByRole("radio", { name: "Últimos 50 sorteios" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Todo o período" }));
    await waitFor(() => expect(screen.getByTestId("where")).not.toHaveTextContent("periodo"));
    expect(screen.queryByTestId("short-period-notice")).toBeNull();
    first.unmount();
    renderAt("/lotofacil/analise?periodo=banana");
    await screen.findByTestId("main-view");
    expect(screen.getByRole("radio", { name: "Todo o período" })).toBeChecked();
  });

  it("disables a window larger than the modality's contests and falls back to full", async () => {
    // Mega-Sena fixture has 135 contests: both windows exist. Use a short Lotofácil artifact for the disabled case.
    serve({ lotofacil: makeFile("lotofacil", 51, 60, lfPattern) });
    renderAt("/lotofacil/analise?periodo=100");
    await screen.findByTestId("main-view");
    expect(screen.getByRole("radio", { name: "Últimos 100 sorteios" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "Últimos 50 sorteios" })).toBeEnabled();
    expect(screen.getByRole("radio", { name: "Todo o período" })).toBeChecked();
    expect(screen.queryByTestId("short-period-notice")).toBeNull();
  });
});
