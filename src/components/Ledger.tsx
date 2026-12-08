import type { Step } from '../engine';
import { Badge } from './Badge';
import { ExprChips, ResultChip } from './Chips';
import { stepAmount } from './StepInfo';
import { Tex } from './Tex';
import { Tooltip } from './Tooltip';
import { useT } from '../i18n/react';

const GROUPS = [
  { level: 'company', title: 'led.company' },
  { level: 'personal', title: 'led.personal' },
  { level: 'total', title: 'led.total' },
] as const satisfies readonly { level: NonNullable<Step['level']>; title: 'led.company' | 'led.personal' | 'led.total' }[];

function Row({ s, showTex, chips }: { s: Step; showTex: boolean; chips: boolean }) {
  const t = useT();
  const isInput = s.provenance !== 'calculated';
  const final = s.key === 'total';
  return (
    <li className={`ledger__row${final ? ' ledger__row--final' : ''}`}>
      <span className="ledger__op" aria-hidden="true">{isInput ? '' : '='}</span>
      <span className="ledger__label">
        {s.label}
        <Tooltip label={t('led.explain', { label: s.label })}><span className="tt-line">{s.explanation}</span><span className="tooltip__ref">{s.lawRef}</span></Tooltip>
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
  const t = useT();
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
            <summary>{t(g.title)}</summary>
            <ol className="ledger">{items.map((s, i) => <Row key={i} s={s} showTex={showTex} chips={chips} />)}</ol>
          </details>
        );
      })}
    </div>
  );
}
