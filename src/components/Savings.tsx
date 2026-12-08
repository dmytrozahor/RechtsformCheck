import { useId, useState } from 'react';
import type { AppliedMeasure, MeasureResult, RankedMeasure, ViewHorizon } from '../engine';
import { HINT_MEASURES, formatEur } from '../engine';
import { FORM_LABEL } from '../labels';
import { measureValue } from '../useModel';
import { Ledger } from './Ledger';
import { Tooltip } from './Tooltip';

const RISK_LABEL = { niedrig: 'Risiko niedrig', mittel: 'Risiko mittel', hoch: 'Risiko hoch' } as const;

function effectText(m: MeasureResult, h: ViewHorizon): string {
  if (h === 'short') return `${formatEur(m.effect)} weniger Steuern dieses Jahr`;
  const e = h === 'medium' ? m.effects.medium : m.effects.long;
  const label = m.npvLabel && Math.abs(e.cumulative) < Math.max(500, Math.abs(e.npv) * 4) ? 'Zinsvorteil' : 'Barwert';
  return `${label} ${formatEur(e.npv)} · kumuliert ${formatEur(e.cumulative)}`;
}

export function MeasureRow({ m, horizon, applied, onApply, onUnapply, detail, salaryLimit, onSalaryLimit, rank }: {
  rank?: RankedMeasure;
  m: MeasureResult; horizon: ViewHorizon; applied: boolean; onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
  detail?: boolean; salaryLimit?: 'faustregel' | 'none'; onSalaryLimit?: (l: 'faustregel' | 'none') => void;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const canApply = !!m.changes || !!m.deltas;
  const v = measureValue(m, horizon);
  return (
    <li className={`measure${applied ? ' measure--applied' : ''}`}>
      <div className="measure__head">
        <div className="measure__title">
          <strong>{m.title}</strong>
          <span className={`badge ${m.type === 'dauerhaft' ? 'badge--positive' : 'badge--warning'}`}>{m.type === 'dauerhaft' ? 'dauerhaft' : 'Stundung'}</span>
          <Tooltip label={`Typ: ${m.type}`}><span>{m.type === 'dauerhaft' ? 'Dauerhafte Ersparnis: Die Steuer entfällt wirklich.' : 'Stundung: Die Steuer wird nur verschoben. Der Vorteil ist der Zinsvorteil, nicht eine niedrigere Gesamtsteuer.'}</span></Tooltip>
        </div>
        <div className="measure__effect num" aria-label={`Effekt ${effectText(m, horizon)}`}>
          <span className={v > 0.5 ? 'pos' : ''}>{effectText(m, horizon)}</span>
        </div>
        <div className="measure__actions">
          {canApply && (applied
            ? <button type="button" className="btn btn--ghost" onClick={() => onUnapply(m.id)}>Zurücksetzen</button>
            : <button type="button" className="btn" onClick={() => onApply({ id: m.id, changes: m.changes, deltas: m.deltas })}>Anwenden</button>)}
          <button type="button" className="btn btn--link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>{open ? 'Weniger' : 'Details'}</button>
        </div>
      </div>
      {rank?.makesCheapest && <p className="measure__meta measure__meta--strong">Macht {FORM_LABEL[m.form]} günstiger als {FORM_LABEL[rank.recommended]} ({formatEur(rank.vsRecommended)} weniger als die empfohlene Option).</p>}
      {rank && !rank.makesCheapest && rank.vsRecommended > 0.5 && <p className="measure__meta measure__meta--strong">{formatEur(rank.vsRecommended)} weniger als die heutige Empfehlung ({FORM_LABEL[rank.recommended]}).</p>}
      {rank && rank.vsRecommended <= 0.5 && !applied && <p className="measure__meta">Senkt nur die Steuer von {FORM_LABEL[m.form]}; die empfohlene Option ({FORM_LABEL[rank.recommended]}) bleibt günstiger.</p>}
      <p className="measure__meta">
        <span className={`risk risk--${m.risk}`} aria-hidden="true" /> {RISK_LABEL[m.risk]} · {m.legalBasis} · gilt für {FORM_LABEL[m.form]}
        {applied && <span className="badge badge--positive"> angewendet</span>}
      </p>
      {open && (
        <div id={id} className="measure__body">
          <p>{m.summary}</p>
          {m.id === 'gmbh-salary-split' && detail && onSalaryLimit && (
            <label className="check">
              <input type="checkbox" checked={salaryLimit === 'none'} onChange={(e) => onSalaryLimit(e.target.checked ? 'none' : 'faustregel')} />
              <span>ohne Begrenzung (Risiko hoch)</span>
            </label>
          )}
          {m.id === 'gmbh-salary-split' && detail && m.unboundedHint && <p className="note">{m.unboundedHint}</p>}
          {m.warnings.map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
          <ul className="conds">{m.conditions.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <Ledger steps={m.steps} grouped={false} chips={false} />
          <p className="hint">Bitte mit Steuerberater:in prüfen. Die Berechnung ist vereinfacht.</p>
        </div>
      )}
    </li>
  );
}

export function SavingsList({ ranked, horizon, applied, limit, onApply, onUnapply, detail, salaryLimit, onSalaryLimit }: {
  ranked: { top: RankedMeasure[]; others: RankedMeasure[] }; horizon: ViewHorizon; applied: AppliedMeasure[]; limit?: number;
  onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
  detail?: boolean; salaryLimit?: 'faustregel' | 'none'; onSalaryLimit?: (l: 'faustregel' | 'none') => void;
}) {
  const isApplied = (id: string) => applied.some((a) => a.id === id);
  const val = (r: RankedMeasure) => (horizon === 'short' ? r.vsRecommended : measureValue(r.m, horizon));
  const top = [...ranked.top, ...ranked.others.filter((r) => isApplied(r.m.id))].sort((x, y) => val(y) - val(x));
  const shown = limit ? top.slice(0, limit) : top;
  const others = ranked.others.filter((r) => !isApplied(r.m.id));
  const row = (r: RankedMeasure) => (
    <MeasureRow key={r.m.id} m={r.m} horizon={horizon} applied={isApplied(r.m.id)} onApply={onApply} onUnapply={onUnapply}
      detail={detail} salaryLimit={salaryLimit} onSalaryLimit={onSalaryLimit} rank={r} />
  );
  return (
    <>
      {shown.length
        ? <ul className="measures">{shown.map(row)}</ul>
        : <p className="hint">Mit Ihren Angaben sehen wir derzeit keinen Sparhebel, der die empfohlene Option noch günstiger macht.</p>}
      {!shown.length && !detail && others.length > 0 && (
        <div className="muted-hint">
          <p className="hint">Was sich ändern würde: Diese Maßnahme macht die empfohlene Option nicht günstiger, senkt aber die Steuer einer anderen Rechtsform.</p>
          <ul className="measures measures--muted">{row(others[0])}</ul>
        </div>
      )}
      {detail && others.length > 0 && (
        <>
          <h3 className="subhead">Für andere Rechtsformen</h3>
          <p className="hint">Diese Maßnahmen senken die Steuer einer Rechtsform, die trotzdem teurer bleibt als die empfohlene Option.</p>
          <ul className="measures">{others.map(row)}</ul>
        </>
      )}
    </>
  );
}

export function HintList() {
  return (
    <div className="hints">
      <h3>Weitere Hinweise (ohne Zahl)</h3>
      {HINT_MEASURES.map((h) => (
        <details key={h.id} className="hint-chip-wrap">
          <summary><span className="hint-chip">{h.title}</span></summary>
          <ul className="conds">{h.checklist.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <p className="tooltip__ref">{h.legalBasis}</p>
        </details>
      ))}
    </div>
  );
}
