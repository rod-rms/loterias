import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Disclosure, ErrorState, ResponsibleGamingNotice } from "../../shared/components";
import { loadBacktest } from "../../shared/lib/backtestLoader";
import { analyzeBacktest, buildAnalysisExport } from "../../shared/lib/backtestAnalysis";
import { BUILD_COMMIT, APP_VERSION } from "../../shared/lib/appVersion";
import { loadDataset } from "../../shared/lib/dataLoaders";
import { loadLedgerSummary, type LedgerSummary } from "../../shared/lib/ledgerSummary";
import { parsePeriodParam, windowBacktest, windowSize, type PeriodChoice } from "../../shared/lib/backtestWindow";
import type { BacktestFile } from "../../shared/lib/backtestSchemas";
import type { Modality } from "../../shared/types";
import { AverageChart, LedgerCard, PrizeChart, ShortAnswer, SpreadChart } from "./analise/lay";
import { TechnicalDetails } from "./analise/technical";
import { periodFromDraws, strategyLabel } from "./analise/format";
import { PeriodSelector } from "./analise/period";

type Draws = { contest: number; drawDate: string }[] | null;
type LoadState = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; file: BacktestFile; draws: Draws };
type LedgerState = { lotofacil: LedgerSummary | "unavailable" | null; megasena: LedgerSummary | "unavailable" | null };

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** UI-001: the shell owns the modality (route /:modalidade/analise); this page no longer has its own toggle. */
export function AnalisePage({ modality }: { modality: Modality }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [ledger, setLedger] = useState<LedgerState>({ lotofacil: null, megasena: null });

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    Promise.all([loadBacktest(modality), loadDataset(modality).catch(() => null)])
      .then(([file, dataset]) => {
        if (cancelled) return;
        setState({ status: "ready", file, draws: dataset?.draws ?? null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: "error", message: err instanceof Error ? err.message : "Falha ao carregar os dados." });
      });
    return () => {
      cancelled = true;
    };
  }, [modality]);

  useEffect(() => {
    let cancelled = false;
    for (const m of ["lotofacil", "megasena"] as const) {
      loadLedgerSummary(m)
        .then((s) => !cancelled && setLedger((cur) => ({ ...cur, [m]: s })))
        .catch(() => !cancelled && setLedger((cur) => ({ ...cur, [m]: "unavailable" })));
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const [searchParams, setSearchParams] = useSearchParams();
  const periodChoice = parsePeriodParam(searchParams.get("periodo"));
  const setPeriodChoice = useCallback(
    (next: PeriodChoice) =>
      setSearchParams(
        (cur) => {
          const params = new URLSearchParams(cur);
          if (next === "todo") params.delete("periodo");
          else params.set("periodo", next);
          return params;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const file = state.status === "ready" ? state.file : null;
  const analysis = useMemo(() => (file ? analyzeBacktest(file) : null), [file]);
  const period = useMemo(() => (file ? periodFromDraws(state.status === "ready" ? state.draws : null, file.range.from, file.range.to) : null), [file, state]);
  // A window larger than the artifact (or an invalid value) falls back to the full period.
  const size = windowSize(periodChoice);
  const effectiveChoice: PeriodChoice = file && size !== null && size > file.range.contestsCount ? "todo" : periodChoice;
  const windowFile = useMemo(() => (file ? windowBacktest(file, windowSize(effectiveChoice)) : null), [file, effectiveChoice]);
  const windowAnalysis = useMemo(() => (windowFile && windowFile !== file ? analyzeBacktest(windowFile) : analysis), [windowFile, file, analysis]);
  const windowPeriod = useMemo(
    () => (windowFile ? periodFromDraws(state.status === "ready" ? state.draws : null, windowFile.range.from, windowFile.range.to) : null),
    [windowFile, state],
  );
  const short = effectiveChoice !== "todo";
  const exportPayload = useMemo(() => (analysis ? buildAnalysisExport(analysis) : null), [analysis]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Análise de resultados</h1>
      </header>

      {state.status === "loading" && (
        <p role="status" className="text-sm text-ink-200">
          Carregando…
        </p>
      )}
      {state.status === "error" && <ErrorState title="Não foi possível mostrar a análise" message={state.message} />}

      {analysis && windowAnalysis && windowFile && windowPeriod && period && state.status === "ready" && (
        <div className="space-y-6" data-testid="main-view">
          <ShortAnswer a={analysis} period={period} />
          <PeriodSelector
            value={effectiveChoice}
            onChange={setPeriodChoice}
            fullContests={state.file.range.contestsCount}
            period={windowPeriod}
            windowContests={windowFile.range.contestsCount}
            windowFrom={windowFile.range.from}
            windowTo={windowFile.range.to}
          />
          <AverageChart a={windowAnalysis} short={short} />
          <PrizeChart a={windowAnalysis} short={short} />
          <SpreadChart a={windowAnalysis} />
          <LedgerCard ledger={ledger} />
        </div>
      )}

      <aside aria-label="Aviso sobre estes resultados" className="border-t border-ink-500 pt-4 text-sm text-ink-200" data-testid="analysis-disclaimer">
        <p>
          <strong className="text-ink-100">Isto descreve o passado.</strong> Os resultados não garantem nem preveem sorteios futuros e não indicam como jogar.
        </p>
        <p className="mt-2">
          O teste com sorteios passados é otimista: as estratégias foram desenhadas e ajustadas por pessoas que já conheciam esse histórico. Ele serve como triagem, não como prova.
        </p>
      </aside>

      {analysis && exportPayload && (
        <Disclosure title="Detalhes técnicos (para auditoria)">
          <TechnicalDetails
            a={analysis}
            onExportCsv={() => download(`analise-backtest-${modality}-${analysis.meta.runId}.csv`, exportPayload.csv, "text/csv;charset=utf-8")}
            onExportJson={() => download(`analise-backtest-${modality}-${analysis.meta.runId}.json`, JSON.stringify(exportPayload.json, null, 2), "application/json")}
          />
        </Disclosure>
      )}

      {analysis && (
        <footer aria-label="Metadados de auditoria" className="border-t border-ink-500 pt-3 text-xs text-ink-200" data-testid="audit-footer">
          <p className="font-medium text-ink-100">Metadados de auditoria</p>
          <dl className="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-[auto_1fr]">
            <dt>Execução (runId)</dt>
            <dd className="break-all font-mono">{analysis.meta.runId}</dd>
            <dt>SHA-256 do arquivo de resultados</dt>
            <dd className="break-all font-mono">{analysis.meta.datasetSha256}</dd>
            <dt>Período</dt>
            <dd className="font-mono">
              {analysis.meta.range.from}–{analysis.meta.range.to} ({analysis.meta.range.contestsCount} concursos)
            </dd>
            <dt>Gerado em</dt>
            <dd className="font-mono">{analysis.meta.generatedAt}</dd>
            <dt>Commit do código do teste</dt>
            <dd className="break-all font-mono">{analysis.meta.codeCommit}</dd>
            <dt>Versões das estratégias</dt>
            <dd className="font-mono">{analysis.strategies.map((s) => `${strategyLabel(s.strategyId)} ${s.strategyVersion}`).join(" · ")}</dd>
            <dt>Esta página</dt>
            <dd className="font-mono" data-testid="build-commit">
              v{APP_VERSION} · build {BUILD_COMMIT}
            </dd>
          </dl>
        </footer>
      )}

      <ResponsibleGamingNotice />
    </div>
  );
}
