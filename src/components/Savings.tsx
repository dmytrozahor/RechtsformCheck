import { useId, useMemo, useState } from 'react';
import type { AppliedMeasure, MeasureResult, RankedMeasure, ViewHorizon } from '../engine';
import { formatEur, hintMeasuresFor } from '../engine';
import type { Msg } from '../i18n';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import { useDepth } from '../state/depth';
import { measureValue } from '../useModel';
import { Ledger } from './Ledger';
import { Tooltip } from './Tooltip';

function effectText(m: MeasureResult, h: ViewHorizon, t: Msg): string {
  if (h === 'short') return t('ms.eff_short', { amount: formatEur(m.effect) });
  const e = h === 'medium' ? m.effects.medium : m.effects.long;
  const label = m.npvLabel && Math.abs(e.cumulative) < Math.max(500, Math.abs(e.npv) * 4) ? t('ms.interest_adv') : t('ms.npv');
  return t('ms.eff_long', { label, npv: formatEur(e.npv), cum: formatEur(e.cumulative) });
}

export function MeasureRow({ m, horizon, applied, onApply, onUnapply, detail, salaryLimit, onSalaryLimit, rank, open: openProp, onToggle }: {
  rank?: RankedMeasure;
  /** controlled expansion (accordion: one row open at a time) */
  open?: boolean; onToggle?: () => void;
  m: MeasureResult; horizon: ViewHorizon; applied: boolean; onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
  detail?: boolean; salaryLimit?: 'faustregel' | 'none'; onSalaryLimit?: (l: 'faustregel' | 'none') => void;
}) {
  const t = useT();
  const L = useLabels();
  const FL = L.form;
  const [openLocal, setOpenLocal] = useState(false);
  const open = openProp ?? openLocal;
  const toggle = () => (onToggle ? onToggle() : setOpenLocal((o) => !o));
  const lern = useDepth() === 'lern';
  const id = useId();
  const canApply = !!m.changes || !!m.deltas;
  const v = measureValue(m, horizon);
  return (
    <li className={`measure${applied ? ' measure--applied' : ''}`}>
      <div className="measure__head">
        <div className="measure__title">
          <strong>{m.title}</strong>
          <span className={`${lern ? 'badge' : 'tag'} ${lern ? 'badge' : 'tag'}--${m.type === 'dauerhaft' ? 'positive' : 'warning'}`}>{L.type[m.type]}</span>
          {lern && <Tooltip label={t('ms.type_label', { type: L.type[m.type] })}><span>{m.type === 'dauerhaft' ? t('ms.type_tip.dauerhaft') : t('ms.type_tip.stundung')}</span></Tooltip>}
        </div>
        <div className="measure__effect num" aria-label={t('ms.effect_aria', { text: effectText(m, horizon, t) })}>
          <span className={v > 0.5 ? 'pos' : ''}>{effectText(m, horizon, t)}</span>
        </div>
        <div className="measure__actions">
          {canApply && (applied
            ? <button type="button" className="btn btn--ghost" onClick={() => onUnapply(m.id)}>{t('ms.reset')}</button>
            : <button type="button" className="btn" onClick={() => onApply({ id: m.id, changes: m.changes, deltas: m.deltas })}>{t('ms.apply')}</button>)}
          <button type="button" className="btn btn--link" aria-expanded={open} aria-controls={id} onClick={toggle}>{open ? t('ms.less') : t('ms.details')}</button>
        </div>
      </div>
      {rank?.makesCheapest && <p className="measure__meta measure__meta--strong">{t('ms.makes_cheapest', { form: FL[m.form], rec: FL[rank.recommended], amount: formatEur(rank.vsRecommended) })}</p>}
      {rank && !rank.makesCheapest && rank.vsRecommended > 0.5 && <p className="measure__meta measure__meta--strong">{t('ms.vs_rec', { amount: formatEur(rank.vsRecommended), rec: FL[rank.recommended] })}</p>}
      {rank && rank.vsRecommended <= 0.5 && !applied && <p className="measure__meta">{t('ms.only_own', { form: FL[m.form], rec: FL[rank.recommended] })}</p>}
      <p className="measure__meta">
        <span className={`risk risk--${m.risk}`} aria-hidden="true" /> {L.risk[m.risk]} · {m.legalBasis} · {t('ms.applies_to', { form: FL[m.form] })}
        {applied && <span className={lern ? 'badge badge--positive' : 'tag tag--positive'}> {t('ms.applied')}</span>}
      </p>
      {open && (
        <div id={id} className="measure__body">
          <p>{m.summary}</p>
          {m.id === 'gmbh-salary-split' && detail && onSalaryLimit && (
            <label className="check">
              <input type="checkbox" checked={salaryLimit === 'none'} onChange={(e) => onSalaryLimit(e.target.checked ? 'none' : 'faustregel')} />
              <span>{t('ms.no_limit')}</span>
            </label>
          )}
          {m.id === 'gmbh-salary-split' && detail && m.unboundedHint && <p className="note">{m.unboundedHint}</p>}
          {m.warnings.map((w, i) => <p key={i} className="note note--warn">{w}</p>)}
          <ul className="conds">{m.conditions.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <Ledger steps={m.steps} grouped={false} chips={false} />
          <p className="hint">{t('ms.check_adviser')}</p>
        </div>
      )}
    </li>
  );
}

export function SavingsList({ ranked, horizon, applied, limit, onApply, onUnapply, detail, salaryLimit, onSalaryLimit, calm }: {
  /** Detail (§9.9): top rows collapsed, one expanded at a time, no "other legal forms" list */
  calm?: boolean;
  ranked: { top: RankedMeasure[]; others: RankedMeasure[] }; horizon: ViewHorizon; applied: AppliedMeasure[]; limit?: number;
  onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void;
  detail?: boolean; salaryLimit?: 'faustregel' | 'none'; onSalaryLimit?: (l: 'faustregel' | 'none') => void;
}) {
  const t = useT();
  const [openId, setOpenId] = useState('');
  const isApplied = (id: string) => applied.some((a) => a.id === id);
  const val = (r: RankedMeasure) => (horizon === 'short' ? r.vsRecommended : measureValue(r.m, horizon));
  const top = [...ranked.top, ...ranked.others.filter((r) => isApplied(r.m.id))].sort((x, y) => val(y) - val(x));
  const shown = limit ? top.slice(0, limit) : top;
  const others = ranked.others.filter((r) => !isApplied(r.m.id));
  const row = (r: RankedMeasure) => (
    <MeasureRow key={r.m.id} m={r.m} horizon={horizon} applied={isApplied(r.m.id)} onApply={onApply} onUnapply={onUnapply}
      detail={detail} salaryLimit={salaryLimit} onSalaryLimit={onSalaryLimit} rank={r}
      {...(calm ? { open: openId === r.m.id, onToggle: () => setOpenId(openId === r.m.id ? '' : r.m.id) } : {})} />
  );
  return (
    <>
      {shown.length
        ? <ul className="measures">{shown.map(row)}</ul>
        : (calm ? null : <p className="hint">{t('ms.none')}</p>)}
      {!calm && !shown.length && !detail && others.length > 0 && (
        <div className="muted-hint">
          <p className="hint">{t('ms.what_changes')}</p>
          <ul className="measures measures--muted">{row(others[0])}</ul>
        </div>
      )}
      {!calm && detail && others.length > 0 && (
        <>
          <h3 className="subhead">{t('ms.others_h')}</h3>
          <p className="hint">{t('ms.others_hint')}</p>
          <ul className="measures">{others.map(row)}</ul>
        </>
      )}
    </>
  );
}

export function HintList() {
  const t = useT();
  const hints = useMemo(() => hintMeasuresFor(t), [t]);
  return (
    <div className="hints">
      <h3>{t('ms.hints_h')}</h3>
      {hints.map((h) => (
        <details key={h.id} className="hint-chip-wrap">
          <summary><span className="hint-chip">{h.title}</span></summary>
          <ul className="conds">{h.checklist.map((c, i) => <li key={i}>{c}</li>)}</ul>
          <p className="tooltip__ref">{h.legalBasis}</p>
        </details>
      ))}
    </div>
  );
}
