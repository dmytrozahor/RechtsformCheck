import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AppliedMeasure, BreakEvenResult, Comparison, LegalForm, RankedMeasure } from '../engine';
import { formatEur, formatPercent } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';

/** "**bold** text": segments between ** are bold. Texts stay in the dictionaries, markup stays out of the translators' way. */
export function Rich({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>;
}

/** Einfach answer: at most two short lines. */
export function CalmAnswer({ comparison, be, onReset }: { comparison: Comparison; be: BreakEvenResult; onReset?: () => void }) {
  const t = useT();
  const FL = useLabels().form;
  const { eligible, results, cheapest } = comparison;
  const other: LegalForm = eligible.find((f) => f !== cheapest) ?? cheapest;
  const diff = results[other].totalTax - results[cheapest].totalTax;
  const tie = diff < 0.5;
  let line2: string | null = null;
  if (!tie && cheapest !== 'GMBH') {
    if (be.status === 'found' && be.profit != null) line2 = t('calm.a2_found', { profit: formatEur(Math.round(be.profit / 1000) * 1000) });
    else if (be.status === 'none') line2 = t('calm.a2_none', { max: formatEur(500000) });
  }
  return (
    <section className="card answer calm-answer" aria-live="polite" aria-labelledby="answer-h">
      <h2 id="answer-h" className="sr-only">{t('app.result')}</h2>
      <p className="answer__sentence">
        {tie ? t('calm.a1_tie', { form: FL[cheapest], other: FL[other] }) : <Rich text={t('calm.a1', { form: FL[cheapest], amount: formatEur(diff), other: FL[other] })} />}
      </p>
      {line2 && <p className="answer__sub">{line2}</p>}
      {onReset && <p className="answer__sub"><button type="button" className="btn btn--link" onClick={onReset}>{t('ms.reset')}</button></p>}
    </section>
  );
}

/** One tile per eligible form: name, total tax (large), effective rate (small). */
export function StatTiles({ comparison }: { comparison: Comparison }) {
  const t = useT();
  const FL = useLabels().form;
  const { eligible, results, cheapest } = comparison;
  return (
    <ul className="tiles" aria-label={t('rt.caption')}>
      {eligible.map((f) => (
        <li key={f} className={`stat tile${f === cheapest ? ' tile--best' : ''}`}>
          <span className="stat__label tile__name">{FL[f]}{f === cheapest && <span className="tile__flag"> · {t('calm.tile_best')}</span>}</span>
          <span className="stat__value">{formatEur(results[f].totalTax)}</span>
          <span className="stat__label">{t('calm.tile_rate', { rate: formatPercent(results[f].effectiveRate) })}</span>
        </li>
      ))}
    </ul>
  );
}

/** Einfach: at most one lever. Nothing at all if there is none. */
export function TipCard({ ranked, applied, onApply, onUnapply, onMore }: {
  ranked: { top: RankedMeasure[]; others: RankedMeasure[] }; applied: AppliedMeasure[];
  onApply: (a: AppliedMeasure) => void; onUnapply: (id: string) => void; onMore: () => void;
}) {
  const t = useT();
  const cand = [...ranked.top].filter((r) => (r.m.changes || r.m.deltas) && r.m.risk !== 'hoch' && !(r.m.id === 'rechtsform' && r.m.form === r.recommended) && r.m.type === 'dauerhaft' && r.vsRecommended > 0.5 && !applied.some((a) => a.id === r.m.id)).sort((a, b) => b.vsRecommended - a.vsRecommended)[0];
  if (!cand && applied.length === 0) return null;
  if (!cand) {
    return (
      <section className="card tip-card" aria-label={t('calm.tip_label')}>
        <p className="tip-card__text">{t('calm.applied_n', { n: applied.length })}</p>
        <div className="tip-card__actions">
          <button type="button" className="btn btn--ghost" onClick={() => applied.forEach((a) => onUnapply(a.id))}>{t('ms.reset')}</button>
          <button type="button" className="btn btn--link" onClick={onMore}>{t('calm.tip_more')}</button>
        </div>
      </section>
    );
  }
  return (
    <section className="card tip-card" aria-label={t('calm.tip_label')}>
      <p className="tip-card__text"><Rich text={t('calm.tip', { title: cand.m.title, amount: formatEur(cand.vsRecommended) })} /></p>
      <div className="tip-card__actions">
        <button type="button" className="btn" onClick={() => onApply({ id: cand.m.id, changes: cand.m.changes, deltas: cand.m.deltas })}>{t('ms.apply')}</button>
        <button type="button" className="btn btn--link" onClick={onMore}>{t('calm.tip_more')}</button>
      </div>
    </section>
  );
}

/** "Teilen" button with a small menu (copy summary, for the tax adviser). */
export function ShareMenu({ onCopy, onAdviser }: { onCopy: () => void; onAdviser: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onDoc = (e: Event) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector<HTMLButtonElement>('.share__btn')?.focus(); } };
    document.addEventListener('mousedown', onDoc); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="share" ref={wrap}>
      <button type="button" className="btn btn--ghost share__btn" aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>{t('calm.share')}</button>
      {open && (
        <div id={id} role="menu" className="share__menu">
          <button ref={first} type="button" role="menuitem" onClick={run(onCopy)}>{t('app.copy')}</button>
          <button type="button" role="menuitem" onClick={run(onAdviser)}>{t('app.adviser')}</button>
        </div>
      )}
    </div>
  );
}

/** ARIA tabs (one panel visible). */
export function Tabs<T extends string>({ label, value, onChange, tabs, children }: { label: string; value: T; onChange: (v: T) => void; tabs: { id: T; label: string }[]; children: ReactNode }) {
  const uid = useId();
  const onKey = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((x) => x.id === value);
    const n = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : -1;
    if (n >= 0) { e.preventDefault(); onChange(tabs[n].id); document.getElementById(`${uid}-${tabs[n].id}`)?.focus(); }
  };
  return (
    <div className="tabs">
      <div className="tabs__list" role="tablist" aria-label={label} onKeyDown={onKey}>
        {tabs.map((x) => (
          <button key={x.id} id={`${uid}-${x.id}`} type="button" role="tab" aria-selected={value === x.id} aria-controls={`${uid}-panel`} tabIndex={value === x.id ? 0 : -1}
            className={value === x.id ? 'is-on' : ''} onClick={() => onChange(x.id)}>{x.label}</button>
        ))}
      </div>
      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${value}`}>{children}</div>
    </div>
  );
}

/** Card that is collapsed until opened (button disclosure, not <details>). */
export function Collapsible({ title, children, open, onToggle }: { title: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  const id = useId();
  return (
    <section className="card collapsible">
      <h2 className="collapsible__h"><button type="button" className="fold__btn" aria-expanded={open} aria-controls={id} onClick={onToggle}><span>{title}</span><span className="fold__chev" aria-hidden="true" /></button></h2>
      {open && <div id={id} className="collapsible__body">{children}</div>}
    </section>
  );
}
