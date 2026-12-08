import type { BreakEvenResult, LegalForm } from '../engine';
import { formatCompactEur, formatEur, formatEur2 } from '../engine';
import { FORM_COLOR, useLabels } from '../labels';
import { useT } from '../i18n/react';
import { niceScale } from './chartUtil';

export function BreakEvenChart({ be, forms, profit, against }: { be: BreakEvenResult; forms: LegalForm[]; profit: number; against: LegalForm }) {
  const FL = useLabels().form;
  const t = useT();
  const W = 560, H = 240, L = 74, R = 12, T = 10, B = 30;
  const s = be.series;
  const x0 = s[0].profit, x1 = s[s.length - 1].profit;
  const { max, ticks: yTicks } = niceScale(Math.max(...s.flatMap((p) => forms.map((f) => p.totals[f]))));
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v: number) => T + (H - T - B) * (1 - v / max);
  const xTicks = [x0, (x0 + x1) / 2, x1];
  const path = (f: LegalForm) => s.map((p, i) => `${i ? 'L' : 'M'}${X(p.profit).toFixed(1)},${Y(p.totals[f]).toFixed(1)}`).join('');
  return (
    <figure className="chart">
      <p className="verdict-line" aria-live="polite">
        {be.status === 'found' && t('be.found', { profit: formatEur(be.profit!), form: FL[against] })}
        {be.status === 'alreadyCheaper' && t('be.already', { profit: formatEur(be.profit!), form: FL[against] })}
        {be.status === 'none' && t('be.none', { from: formatEur(20000), to: formatEur(500000), form: FL[against] })}
        {be.optimized && ` ${t('be.opt_prefix')} ${be.optimized.status === 'found' ? t('be.opt_found', { profit: formatEur(be.optimized.profit!) }) : be.optimized.status === 'alreadyCheaper' ? t('be.opt_already', { profit: formatEur(be.optimized.profit!) }) : t('be.opt_none')}`}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('be.aria')}>
        {yTicks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} style={{ stroke: 'var(--chart-grid)' }} /><text x={L - 6} y={Y(t) + 4} textAnchor="end" className="axis">{formatCompactEur(t)}</text></g>)}
        {xTicks.map((t, k) => <text key={t} x={X(t)} y={H - 10} textAnchor={k === 0 ? 'start' : k === xTicks.length - 1 ? 'end' : 'middle'} className="axis">{formatCompactEur(t)}</text>)}
        {profit >= x0 && profit <= x1 && <g><line x1={X(profit)} x2={X(profit)} y1={T} y2={H - B} className="refline" /><text x={X(profit) + 4} y={T + 10} className="axis">{t('be.yourprofit')}</text></g>}
        {be.status === 'found' && <line x1={X(be.profit!)} x2={X(be.profit!)} y1={T} y2={H - B} className="refline refline--be" />}
        {be.optimized && s[0].gmbhOptimized !== undefined && forms.includes('GMBH') && (
          <path d={s.map((p, i) => `${i ? 'L' : 'M'}${X(p.profit).toFixed(1)},${Y(p.gmbhOptimized ?? p.totals.GMBH).toFixed(1)}`).join('')} fill="none" style={{ stroke: FORM_COLOR.GMBH }} strokeWidth={2} strokeDasharray="5 3"><title>{t('be.opt_title')}</title></path>
        )}
        {forms.map((f) => <path key={f} d={path(f)} fill="none" style={{ stroke: FORM_COLOR[f] }} strokeWidth={f === 'GMBH' ? 3 : 2} strokeLinejoin="round"><title>{t('be.line_title', { form: FL[f], total: formatEur2(s[s.length - 1].totals[f]), profit: formatEur(x1) })}</title></path>)}
      </svg>
      <figcaption className="chart-legend">
        {forms.map((f) => <span key={f}><i className="swatch" style={{ background: FORM_COLOR[f] }} aria-hidden />{FL[f]}</span>)}
        {be.optimized && <span><i className="swatch swatch--dash" style={{ borderTop: `2px dashed ${FORM_COLOR.GMBH}`, background: 'none', height: 0 }} aria-hidden />{t('be.opt_legend')}</span>}
        {be.status === 'found' && <span><i className="swatch swatch--line" aria-hidden />{t('be.marker')}</span>}
      </figcaption>
    </figure>
  );
}
