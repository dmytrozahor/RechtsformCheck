import type { LegalForm, Taxes } from '../engine';
import { formatCompactEur, formatEur2 } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';
import { niceScale } from './chartUtil';

const SERIES = [
  { id: 'gewst', label: 'lbl.tax.gewst', color: 'var(--tax-gewst)', keys: ['gewst'] },
  { id: 'est', label: 'lbl.tax.est', color: 'var(--tax-est)', keys: ['est'] },
  { id: 'kst', label: 'lbl.tax.kst', color: 'var(--tax-kst)', keys: ['kst'] },
  { id: 'abg', label: 'ch.series.abg', color: 'var(--tax-abgeltung)', keys: ['abgeltung', 'extra'] },
  { id: 'soli', label: 'ch.series.soli', color: 'var(--tax-soli)', keys: ['soliEst', 'soliKst', 'soliAbgeltung'] },
] as const;

export function BurdenChart({ taxes, extra = {}, forms }: { taxes: Record<LegalForm, Taxes>; extra?: Partial<Record<LegalForm, number>>; forms: LegalForm[] }) {
  const FL = useLabels().form;
  const tt = useT();
  const W = 480, H = 240, L = 70, R = 8, T = 10, B = 36;
  const val = (f: LegalForm, keys: readonly string[]) => keys.reduce((a, k) => a + (k === 'extra' ? extra[f] ?? 0 : taxes[f][k as keyof Taxes]), 0);
  const totals = forms.map((f) => SERIES.reduce((a, s) => a + val(f, s.keys), 0));
  const { max, ticks } = niceScale(Math.max(...totals, 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const band = (W - L - R) / forms.length;
  const bw = Math.min(64, band * 0.6);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={tt('ch.burden_aria')}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} style={{ stroke: 'var(--chart-grid)' }} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" className="axis">{formatCompactEur(t)}</text>
          </g>
        ))}
        {forms.map((f, idx) => {
          const x = L + band * idx + (band - bw) / 2;
          let acc = 0;
          return (
            <g key={f}>
              {SERIES.map((s) => {
                const v = val(f, s.keys);
                if (v <= 0) return null;
                const y1 = y(acc + v), h = y(acc) - y1;
                acc += v;
                return <rect key={s.id} x={x} y={y1} width={bw} height={Math.max(h, 0)} style={{ fill: s.color, stroke: 'var(--c-surface)', strokeWidth: 1 }}><title>{tt('ch.bar_title', { form: FL[f], series: tt(s.label), amount: formatEur2(v) })}</title></rect>;
              })}
              <text x={x + bw / 2} y={y(acc) - 5} textAnchor="middle" className="bar-total">{formatCompactEur(acc)}</text>
              <text x={x + bw / 2} y={H - 14} textAnchor="middle" className="axis axis--cat">{FL[f]}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="chart-legend">
        {SERIES.filter((s) => forms.some((f) => val(f, s.keys) > 0)).map((s) => <span key={s.id}><i className="swatch" style={{ background: s.color }} aria-hidden />{tt(s.label)}</span>)}
      </figcaption>
    </figure>
  );
}
