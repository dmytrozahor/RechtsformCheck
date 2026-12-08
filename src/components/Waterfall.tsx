import type { LegalForm, Taxes } from '../engine';
import { formatCompactShort, formatEur2 } from '../engine';
import { useLabels } from '../labels';
import { useT } from '../i18n/react';

export interface WaterfallData { form: LegalForm; profit: number; taxes: Taxes; extraTax: number; net: number; retained: number }

/** Small multiples: Gewinn → − GewSt → − KSt/Soli → − ESt/Soli/Abgeltung → Netto (+ einbehalten). */
export function Waterfall({ data }: { data: WaterfallData[] }) {
  return (
    <div className="waterfalls">
      {data.map((d) => <WF key={d.form} d={d} />)}
    </div>
  );
}

function WF({ d }: { d: WaterfallData }) {
  const FL = useLabels().form;
  const t = useT();
  const W = 300, H = 170, L = 6, R = 6, T = 16, B = 44;
  const gew = d.taxes.gewst;
  const kst = d.taxes.kst + d.taxes.soliKst;
  const pers = d.taxes.est + d.taxes.soliEst + d.taxes.abgeltung + d.taxes.soliAbgeltung + d.extraTax;
  const total = Math.max(d.profit, 1);
  const bars: { label: string; from: number; to: number; cls: string; value: number }[] = [];
  let level = d.profit;
  bars.push({ label: t('wf.profit'), from: 0, to: d.profit, cls: 'wf-total', value: d.profit });
  for (const [label, v] of [[t('wf.gewst'), gew], [t('wf.kst'), kst], [t('wf.est'), pers]] as const) {
    if (v <= 0.005) continue;
    bars.push({ label, from: level - v, to: level, cls: 'wf-tax', value: -v });
    level -= v;
  }
  bars.push({ label: t('wf.net'), from: 0, to: Math.max(0, d.net), cls: 'wf-net', value: d.net });
  if (d.retained > 0.5) bars.push({ label: t('wf.reserve'), from: Math.max(0, d.net), to: Math.max(0, d.net) + d.retained, cls: 'wf-keep', value: d.retained });
  const bw = (W - L - R) / bars.length;
  const Y = (v: number) => T + (H - T - B) * (1 - v / total);
  return (
    <figure className="chart wf">
      <figcaption className="wf-title">{FL[d.form]}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('wf.aria', { form: FL[d.form], profit: formatEur2(d.profit), net: formatEur2(d.net) })}>
        {bars.map((b, i) => {
          const x = L + bw * i + bw * 0.14, w = bw * 0.72;
          return (
            <g key={i}>
              <rect x={x} y={Y(b.to)} width={w} height={Math.max(1, Y(b.from) - Y(b.to))} className={b.cls}><title>{`${b.label}: ${formatEur2(b.value)}`}</title></rect>
              <text x={x + w / 2} y={Y(b.to) - 3} textAnchor="middle" className="wf-val">{b.value < 0 ? '−' : ''}{formatCompactShort(Math.abs(b.value))}</text>
              <text x={x + w / 2} y={H - 28} textAnchor="middle" className="wf-lab">{b.label}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
