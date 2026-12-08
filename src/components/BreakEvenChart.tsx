import type { BreakEvenResult, LegalForm } from '../engine';
import { formatCompactEur, formatEur, formatEur2 } from '../engine';
import { FORM_COLOR, FORM_LABEL } from '../labels';
import { niceScale } from './chartUtil';

export function BreakEvenChart({ be, forms, profit, against }: { be: BreakEvenResult; forms: LegalForm[]; profit: number; against: LegalForm }) {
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
        {be.status === 'found' && <>Bei aktuellen Einstellungen lohnt sich die GmbH ab ca. <strong>{formatEur(be.profit!)}</strong> Gewinn (gegenüber {FORM_LABEL[against]}).</>}
        {be.status === 'alreadyCheaper' && <>Bei aktuellen Einstellungen ist die GmbH im gesamten Bereich ab {formatEur(be.profit!)} günstiger als {FORM_LABEL[against]}.</>}
        {be.status === 'none' && <>Bei aktuellen Einstellungen ist die GmbH im Bereich 20.000 bis 500.000 € nicht günstiger als {FORM_LABEL[against]}. Eine niedrigere Ausschüttung ändert das.</>}
        {be.optimized && <> Mit optimiertem GF-Gehalt: {be.optimized.status === 'found' ? <>ab ca. <strong>{formatEur(be.optimized.profit!)}</strong> Gewinn.</> : be.optimized.status === 'alreadyCheaper' ? <>bereits ab {formatEur(be.optimized.profit!)}.</> : <>ebenfalls nicht günstiger.</>}</>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Liniendiagramm: Steuern gesamt je Rechtsform in Abhängigkeit vom Gewinn">
        {yTicks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} style={{ stroke: 'var(--chart-grid)' }} /><text x={L - 6} y={Y(t) + 4} textAnchor="end" className="axis">{formatCompactEur(t)}</text></g>)}
        {xTicks.map((t, k) => <text key={t} x={X(t)} y={H - 10} textAnchor={k === 0 ? 'start' : k === xTicks.length - 1 ? 'end' : 'middle'} className="axis">{formatCompactEur(t)}</text>)}
        {profit >= x0 && profit <= x1 && <g><line x1={X(profit)} x2={X(profit)} y1={T} y2={H - B} className="refline" /><text x={X(profit) + 4} y={T + 10} className="axis">Ihr Gewinn</text></g>}
        {be.status === 'found' && <line x1={X(be.profit!)} x2={X(be.profit!)} y1={T} y2={H - B} className="refline refline--be" />}
        {be.optimized && s[0].gmbhOptimized !== undefined && forms.includes('GMBH') && (
          <path d={s.map((p, i) => `${i ? 'L' : 'M'}${X(p.profit).toFixed(1)},${Y(p.gmbhOptimized ?? p.totals.GMBH).toFixed(1)}`).join('')} fill="none" style={{ stroke: FORM_COLOR.GMBH }} strokeWidth={2} strokeDasharray="5 3"><title>GmbH mit optimiertem GF-Gehalt</title></path>
        )}
        {forms.map((f) => <path key={f} d={path(f)} fill="none" style={{ stroke: FORM_COLOR[f] }} strokeWidth={f === 'GMBH' ? 3 : 2} strokeLinejoin="round"><title>{`${FORM_LABEL[f]}: ${formatEur2(s[s.length - 1].totals[f])} bei ${formatEur(x1)}`}</title></path>)}
      </svg>
      <figcaption className="chart-legend">
        {forms.map((f) => <span key={f}><i className="swatch" style={{ background: FORM_COLOR[f] }} aria-hidden />{FORM_LABEL[f]}</span>)}
        {be.optimized && <span><i className="swatch swatch--dash" style={{ borderTop: `2px dashed ${FORM_COLOR.GMBH}`, background: 'none', height: 0 }} aria-hidden />GmbH mit optimiertem Gehalt</span>}
        {be.status === 'found' && <span><i className="swatch swatch--line" aria-hidden />Break-even</span>}
      </figcaption>
    </figure>
  );
}
