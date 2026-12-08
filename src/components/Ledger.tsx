import type { Step } from '../engine';
import { Badge } from './Badge';
import { ExprChips, ResultChip } from './Chips';
import { stepAmount } from './StepInfo';
import { Tex } from './Tex';
import { Tooltip } from './Tooltip';

const GROUPS: { level: NonNullable<Step['level']>; title: string }[] = [
  { level: 'company', title: 'Unternehmensebene' },
  { level: 'personal', title: 'Gesellschafterebene' },
  { level: 'total', title: 'Ergebnis' },
];

function Row({ s, showTex, chips }: { s: Step; showTex: boolean; chips: boolean }) {
  const isInput = s.provenance !== 'calculated';
  const final = s.key === 'total';
  return (
    <li className={`ledger__row${final ? ' ledger__row--final' : ''}`}>
      <span className="ledger__op" aria-hidden="true">{isInput ? '' : '='}</span>
      <span className="ledger__label">
        {s.label}
        <Tooltip label={`Erklärung: ${s.label}`}><span className="tt-line">{s.explanation}</span><span className="tooltip__ref">{s.lawRef}</span></Tooltip>
      </span>
      <span className="ledger__badge"><Badge p={s.provenance} /></span>
      <span className="ledger__amount num">{stepAmount(s)}</span>
      {s.lawRef && <span className="ledger__ref"><span className="lawref">{s.lawRef}</span></span>}
      {chips && s.expr.t !== 'num' && (
        <span className="ledger__chips"><ExprChips e={s.expr} /> <span className="chip-op">=</span> <ResultChip text={stepAmount(s)} /></span>
      )}
      {chips && s.detail && <span className="ledger__detail">{s.detail}</span>}
      {showTex && s.expr.t !== 'num' && <span className="ledger__tex"><Tex src={s.tex} /></span>}
    </li>
  );
}

/** Rechenkette: vertical ledger like a tax assessment. */
export function Ledger({ steps, showTex = false, chips = true, grouped = true }: { steps: Step[]; showTex?: boolean; chips?: boolean; grouped?: boolean }) {
  if (!grouped || steps.every((s) => !s.level)) {
    return <ol className="ledger">{steps.map((s, i) => <Row key={i} s={s} showTex={showTex} chips={chips} />)}</ol>;
  }
  return (
    <div className="ledger-groups">
      {GROUPS.map((g) => {
        const items = steps.filter((s) => s.level === g.level);
        if (!items.length) return null;
        return (
          <details key={g.level} className="ledger-group" open>
            <summary>{g.title}</summary>
            <ol className="ledger">{items.map((s, i) => <Row key={i} s={s} showTex={showTex} chips={chips} />)}</ol>
          </details>
        );
      })}
    </div>
  );
}
