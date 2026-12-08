import { useId, useState } from 'react';
import type { AppliedMeasure, MeasureResult, ViewHorizon } from '../engine';
import { formatEur, formatPercent } from '../engine';
import { FORM_LABEL } from '../labels';
import { Ledger } from './Ledger';
import { Tooltip } from './Tooltip';

const sign = (v: number) => (v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : '');
const money = (v: number) => `${v > 0.5 ? '+' : v < -0.5 ? '−' : ''}${formatEur(Math.abs(v))}`;

const WHAT: Record<string, { short: string; sub: string }> = {
  gewinnverwendung: { short: 'Vermögensvorteil des Einbehaltens', sub: 'Dieses Jahr: Steuerunterschied. Danach: Vermögen am Ende nach Steuern (Barwert). Einbehalten: Rendite in der GmbH, Schlussausschüttung. Ausschütten: Nettodividende wird privat zur selben Rendite angelegt (Abgeltungsteuer, Sparer-Pauschbetrag einmal je Jahr). Positiv: Einbehalten lässt Sie reicher zurück.' },
  gesellschafterdarlehen: { short: 'Darlehen spart', sub: 'Positiv: Darlehen ist günstiger als Eigenkapital.' },
  bankdarlehen: { short: 'Zinsen sparen Steuern', sub: 'Steuerersparnis durch den Zinsabzug (die Zinsen selbst kosten mehr).' },
  'schuett-aus-hol-zurueck': { short: 'Vermögensvorteil gegenüber Einbehalten', sub: 'Dieses Jahr: Steuerunterschied. Danach: Vermögen am Ende nach Steuern (Barwert). Die Nettodividende wird als Eigenkapital wieder eingelegt (später steuerfrei zurückzahlbar, Einlagenkonto). Negativ: Sie sind ärmer als beim einfachen Einbehalten.' },
  '34a': { short: 'Vermögensvorteil der §34a-Besteuerung', sub: 'Dieses Jahr: Steuerunterschied. Danach: Vermögen am Ende nach Steuern (Barwert). §34a: Gewinn bleibt im Betrieb (Rendite dort mit dem Grenzsteuersatz besteuert), Nachversteuerung bei Entnahme. Regeltarif: Gewinn wird normal besteuert, entnommen und privat angelegt. Positiv: §34a lässt Sie reicher zurück.' },
};

function Row({ m, horizon, applied, onApply, onUnapply }: {
  m: MeasureResult; horizon: ViewHorizon; applied: boolean; onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const w = WHAT[m.id];
  const cols: [string, number, ViewHorizon][] = m.wealth
    ? [['Dieses Jahr (Steuer)', m.effect, 'short'], ['Vermögensvorteil, Barwert 5 J.', m.wealth.medium.npv, 'medium'], ['Vermögensvorteil, Barwert 10 J.', m.wealth.long.npv, 'long']]
    : [['Dieses Jahr', m.effect, 'short'], ['Barwert 5 J.', m.effects.medium.npv, 'medium'], ['Barwert 10 J.', m.effects.long.npv, 'long']];
  return (
    <li className={`fin${applied ? ' measure--applied' : ''}`}>
      <div className="fin__head">
        <strong className="fin__title">{m.title}</strong>
        <span className={`badge ${m.type === 'dauerhaft' ? 'badge--positive' : 'badge--warning'}`}>{m.type === 'dauerhaft' ? 'dauerhaft' : 'Stundung'}</span>
        <Tooltip label={`Info: ${m.title}`}><span>{w?.sub}</span></Tooltip>
        <span className="fin__form">gilt für {FORM_LABEL[m.form]}</span>
        <div className="fin__actions">
          {m.changes && (applied
            ? <button type="button" className="btn btn--ghost" onClick={() => onUnapply(m.id)}>Zurücksetzen</button>
            : <button type="button" className="btn" onClick={() => onApply({ id: m.id, changes: m.changes })}>Anwenden</button>)}
          <button type="button" className="btn btn--link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>{open ? 'Weniger' : 'Details'}</button>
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
          <p className="hint">{w?.short}: {w?.sub} Barwert = auf heute abgezinst (Kalkulationszins aus „Planung“).{m.wealth ? ' Vermögensvorteil = Unterschied des Endvermögens nach allen Steuern, nicht nur der gezahlten Steuern.' : ''}</p>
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
  const max = Math.max(0.01, ...items.map((i) => Math.abs(i.rate)));
  return (
    <div className="costbars" role="img" aria-label={`Kapitalkosten nach Steuern: ${items.map((i) => `${i.label} ${(i.rate < 0 ? `Vorteil ${formatPercent(-i.rate)}` : formatPercent(i.rate))}`).join(', ')}`}>
      {items.map((i) => (
        <div key={i.label} className="costbars__row">
          <span className="costbars__label">{i.label}</span>
          <span className="costbars__track"><span className={`costbars__bar${i.rate < 0 ? ' costbars__bar--neg' : ''}`} style={{ width: `${(Math.abs(i.rate) / max) * 100}%` }} /></span>
          <span className="num costbars__val">{i.rate < -0.00005 ? `Vorteil ${formatPercent(-i.rate)}` : formatPercent(i.rate)}</span>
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
  const bank = measures.find((m) => m.id === 'bankdarlehen');
  const loan = measures.find((m) => m.id === 'gesellschafterdarlehen');
  const bars: { label: string; rate: number; note: string }[] = [];
  if (bank) bars.push({ label: 'Bankdarlehen', rate: bank.facts!.afterTaxCostRate, note: `Zins ${formatPercent(bankRate)} × (1 − ${formatPercent(bank.facts!.marginalRate)})` });
  if (loan) bars.push({ label: 'Gesellschafterdarlehen', rate: (loan.facts!.totalLoan - loan.facts!.totalEquity) / loan.facts!.loan, note: 'Mehr-/Minderbelastung der Gruppe gegenüber Eigenkapital, je € Darlehen' });
  if (bars.length) bars.push({ label: 'Eigenkapital', rate: 0, note: 'keine Zinsen; Rückfluss nur über Dividenden' });
  return (
    <section className="card" aria-labelledby="fin-h">
      <h2 id="fin-h">Finanzierung & Gewinnverwendung</h2>
      <p className="hint">Vergleiche zum Nachdenken, nicht als Rangliste der Sparhebel. Beträge: positiv = weniger Steuern. Kapitalbedarf und Zinsen stehen unter „Finanzierung & Gewinnverwendung“ links.</p>
      {bars.length > 0 && <><h3 className="subhead">Kapitalkosten nach Steuern</h3><CostBars items={bars} /></>}
      <ul className="fins">
        {measures.map((m) => <Row key={m.id} m={m} horizon={horizon} applied={applied.some((a) => a.id === m.id)} onApply={onApply} onUnapply={onUnapply} />)}
      </ul>
    </section>
  );
}
