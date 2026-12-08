import type { LegalForm, Projection } from '../engine';
import { formatCompactEur, formatEur2 } from '../engine';
import { FORM_COLOR, useLabels } from '../labels';
import { useT } from '../i18n/react';
import { niceScale } from './chartUtil';

export function CumulativeChart({ p, forms }: { p: Projection; forms: LegalForm[] }) {
  const FL = useLabels().form;
  const t = useT();
  const W = 480, H = 220, L = 74, R = 12, T = 10, B = 28;
  const { max, ticks } = niceScale(Math.max(...forms.flatMap((f) => p.byForm[f].cumulative)));
  const n = p.years.length;
  const X = (k: number) => L + (n === 1 ? 0 : (k / (n - 1)) * (W - L - R));
  const Y = (v: number) => T + (H - T - B) * (1 - v / max);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('cu.aria')}>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={Y(t)} y2={Y(t)} style={{ stroke: 'var(--chart-grid)' }} /><text x={L - 6} y={Y(t) + 4} textAnchor="end" className="axis">{formatCompactEur(t)}</text></g>)}
        {p.years.map((y, k) => (k % (n > 6 ? 3 : 1) === 0 || k === n - 1) && <text key={y} x={X(k)} y={H - 8} textAnchor={k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle'} className="axis">{y}</text>)}
        {forms.map((f) => (
          <path key={f} d={p.byForm[f].cumulative.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('')} fill="none" style={{ stroke: FORM_COLOR[f] }} strokeWidth={f === 'GMBH' ? 3 : 2}>
            <title>{t('cu.title', { form: FL[f], total: formatEur2(p.byForm[f].total) })}</title>
          </path>
        ))}
      </svg>
      <figcaption className="chart-legend">{forms.map((f) => <span key={f}><i className="swatch" style={{ background: FORM_COLOR[f] }} aria-hidden />{FL[f]}</span>)}</figcaption>
    </figure>
  );
}
