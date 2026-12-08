import { useId, useState } from 'react';
import type { AppliedMeasure, MeasureResult, ViewHorizon } from '../engine';
import { formatEur, formatPercent } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import type { Msg } from '../i18n';
import { Ledger } from './Ledger';
import { Tooltip } from './Tooltip';
import { useDepth } from '../state/depth';

const sign = (v: number) => (v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : '');
const money = (v: number) => `${v > 0.5 ? '+' : v < -0.5 ? '−' : ''}${formatEur(Math.abs(v))}`;

const WHAT_IDS = ['gewinnverwendung', 'gesellschafterdarlehen', 'bankdarlehen', 'schuett-aus-hol-zurueck', '34a'] as const;
function whatFor(t: Msg, id: string): { short: string; sub: string } | undefined {
  return (WHAT_IDS as readonly string[]).includes(id)
    ? { short: t(`fin.what.${id as typeof WHAT_IDS[number]}.short` as 'fin.what.34a.short'), sub: t(`fin.what.${id as typeof WHAT_IDS[number]}.sub` as 'fin.what.34a.sub') }
    : undefined;
}

function Row({ m, horizon, applied, onApply, onUnapply }: {
  m: MeasureResult; horizon: ViewHorizon; applied: boolean; onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
}) {
  const t = useT();
  const L = useLabels();
  const lern = useDepth() === 'lern';
  const [open, setOpen] = useState(false);
  const id = useId();
  const w = whatFor(t, m.id);
  const cols: [string, number, ViewHorizon][] = m.wealth
    ? [[t('fin.col.year_tax'), m.effect, 'short'], [t('fin.col.wealth5'), m.wealth.medium.npv, 'medium'], [t('fin.col.wealth10'), m.wealth.long.npv, 'long']]
    : [[t('fin.col.year'), m.effect, 'short'], [t('fin.col.npv5'), m.effects.medium.npv, 'medium'], [t('fin.col.npv10'), m.effects.long.npv, 'long']];
  return (
    <li className={`fin${applied ? ' measure--applied' : ''}`}>
      <div className="fin__head">
        <strong className="fin__title">{m.title}</strong>
        <span className={`${lern ? 'badge' : 'tag'} ${lern ? 'badge' : 'tag'}--${m.type === 'dauerhaft' ? 'positive' : 'warning'}`}>{L.type[m.type]}</span>
        <Tooltip label={t('fin.info', { title: m.title })}><span>{w?.sub}</span></Tooltip>
        <span className="fin__form">{t('ms.applies_to', { form: L.form[m.form] })}</span>
        <div className="fin__actions">
          {m.changes && (applied
            ? <button type="button" className="btn btn--ghost" onClick={() => onUnapply(m.id)}>{t('ms.reset')}</button>
            : <button type="button" className="btn" onClick={() => onApply({ id: m.id, changes: m.changes })}>{t('ms.apply')}</button>)}
          <button type="button" className="btn btn--link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>{open ? t('ms.less') : t('ms.details')}</button>
        </div>
      </div>
      <dl className="fin__nums">
        {cols.map(([l, v, h]) => (
          <div key={l} className={h === horizon ? 'is-active' : ''}><dt>{l}</dt><dd className={`num ${sign(v)}`}>{money(v)}</dd></div>
        ))}
      </dl>
      <p className="measure__meta">{m.summary}</p>
      {m.warnings.map((x, i) => <p key={i} className="note note--warn">{x}</p>)}
      {open && (
        <div id={id} className="measure__body">
          <p className="hint">{w?.short}: {w?.sub} {t('fin.detail_tail')}{m.wealth ? ` ${t('fin.detail_wealth')}` : ''}</p>
          <ul className="conds">{m.conditions.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <Ledger steps={m.steps} grouped={false} chips={false} />
          <p className="tooltip__ref">{m.legalBasis}</p>
        </div>
      )}
    </li>
  );
}

/** Small bar comparison: Kapitalkosten nach Steuern je Finanzierungsquelle (% p. a. auf den Betrag). */
function CostBars({ items }: { items: { label: string; rate: number; note: string }[] }) {
  const t = useT();
  const adv = (r: number) => t('fin.adv', { rate: formatPercent(-r) });
  const max = Math.max(0.01, ...items.map((i) => Math.abs(i.rate)));
  return (
    <div className="costbars" role="img" aria-label={t('fin.costs_aria', { list: items.map((i) => `${i.label} ${i.rate < 0 ? adv(i.rate) : formatPercent(i.rate)}`).join(', ') })}>
      {items.map((i) => (
        <div key={i.label} className="costbars__row">
          <span className="costbars__label">{i.label}</span>
          <span className="costbars__track"><span className={`costbars__bar${i.rate < 0 ? ' costbars__bar--neg' : ''}`} style={{ width: `${(Math.abs(i.rate) / max) * 100}%` }} /></span>
          <span className="num costbars__val">{i.rate < -0.00005 ? adv(i.rate) : formatPercent(i.rate)}</span>
          <span className="costbars__note">{i.note}</span>
        </div>
      ))}
    </div>
  );
}

export function FinancingCard({ measures, horizon, applied, bankRate, onApply, onUnapply }: {
  measures: MeasureResult[]; horizon: ViewHorizon; applied: AppliedMeasure[]; bankRate: number;
  onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
}) {
  const t = useT();
  const bank = measures.find((m) => m.id === 'bankdarlehen');
  const loan = measures.find((m) => m.id === 'gesellschafterdarlehen');
  const bars: { label: string; rate: number; note: string }[] = [];
  if (bank) bars.push({ label: t('fin.bank'), rate: bank.facts!.afterTaxCostRate, note: t('fin.bank_note', { rate: formatPercent(bankRate), marg: formatPercent(bank.facts!.marginalRate) }) });
  if (loan) bars.push({ label: t('fin.loan'), rate: (loan.facts!.totalLoan - loan.facts!.totalEquity) / loan.facts!.loan, note: t('fin.loan_note') });
  if (bars.length) bars.push({ label: t('fin.equity'), rate: 0, note: t('fin.equity_note') });
  return (
    <section className="card" aria-labelledby="fin-h">
      <h2 id="fin-h">{t('fin.title')}</h2>
      <p className="hint">{t('fin.intro')}</p>
      {bars.length > 0 && <><h3 className="subhead">{t('fin.costs_h')}</h3><CostBars items={bars} /></>}
      <ul className="fins">
        {measures.map((m) => <Row key={m.id} m={m} horizon={horizon} applied={applied.some((a) => a.id === m.id)} onApply={onApply} onUnapply={onUnapply} />)}
      </ul>
    </section>
  );
}
