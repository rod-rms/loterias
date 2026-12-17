import { periodAvailable, type PeriodChoice } from "../../../shared/lib/backtestWindow";
import type { Period } from "./format";
import { nf } from "./format";

/** ANL-004: period selector (segmented radio group). Plain wording; state lives in the URL (`?periodo=`). */

const OPTIONS: Array<{ value: PeriodChoice; label: string }> = [
  { value: "todo", label: "Todo o período" },
  { value: "100", label: "Últimos 100 sorteios" },
  { value: "50", label: "Últimos 50 sorteios" },
];

export const SHORT_PERIOD_NOTICE =
  "Em períodos curtos o acaso varia muito: diferenças entre estratégias aqui costumam ser só sorte. Para ver a variação normal do acaso, use 'Todo o período'.";

export function PeriodSelector({
  value,
  onChange,
  fullContests,
  period,
  windowContests,
  windowFrom,
  windowTo,
}: {
  value: PeriodChoice;
  onChange: (next: PeriodChoice) => void;
  /** Contests in the modality's full backtest range (options larger than this are disabled). */
  fullContests: number;
  /** Dates of the selected window (null when the dataset is unavailable). */
  period: Period;
  windowContests: number;
  windowFrom: number;
  windowTo: number;
}) {
  const when = period.firstDate && period.lastDate ? `de ${period.firstDate} a ${period.lastDate}` : `concursos ${windowFrom} a ${windowTo}`;
  return (
    <section aria-label="Período dos gráficos" className="border-t border-ink-500 pt-4" data-testid="period-selector">
      <h2 id="period-selector-title" className="text-base font-semibold text-ink-100">
        Período dos gráficos
      </h2>
      <div role="radiogroup" aria-labelledby="period-selector-title" className="mt-2 flex flex-wrap gap-2">
        {OPTIONS.map((o) => {
          const disabled = !periodAvailable(o.value, fullContests);
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              className={`inline-flex min-h-[44px] cursor-pointer items-center rounded border px-3 py-2 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-focus ${
                checked ? "border-brand-action bg-brand-action/20 font-medium text-ink-100" : "border-ink-500 text-ink-200"
              } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <input
                type="radio"
                name="periodo"
                value={o.value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-ink-200" data-testid="period-caption">
        {value === "todo" ? "Todo o período" : `Últimos ${value} sorteios`}: {when}; n = {nf(0).format(windowContests)} sorteios.
      </p>
      {value !== "todo" && (
        <p role="note" className="mt-2 text-sm text-amber-100" data-testid="short-period-notice">
          {SHORT_PERIOD_NOTICE}
        </p>
      )}
    </section>
  );
}
