import type { Step } from '../engine';
import { formatEur2, formatPercent } from '../engine';
import { ExprChips, ResultChip } from './Chips';

export const stepAmount = (s: Step) => (s.unit === 'percent' ? formatPercent(s.amount) : s.unit === 'factor' ? String(s.amount) : formatEur2(s.amount));

/** Tooltip content: formula chips (operands colored by provenance), result chip, § reference and explanation. */
export function StepInfo({ step, note }: { step?: Step; note?: string }) {
  return (
    <>
      {note && <span className="tt-line">{note}</span>}
      {step && (
        <>
          <span className="tooltip__formula tooltip__chips">
            {step.expr.t !== 'num' ? <><ExprChips e={step.expr} /> <span className="chip-op">=</span> <ResultChip text={stepAmount(step)} /></> : step.formula}
          </span>
          <span className="tooltip__ref">{step.lawRef ? `${step.lawRef} – ` : ''}{step.explanation}</span>
        </>
      )}
    </>
  );
}
