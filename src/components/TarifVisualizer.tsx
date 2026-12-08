import type { Assessment, LegalForm, Result } from '../engine';
import { PARAMS_2026, estTarif, formatEur, formatPercent } from '../engine';
import { FORM_COLOR, FORM_LABEL } from '../labels';

/** §32a curve: marginal and average rate (0–300.000 €), zone boundaries, markers per form. */
export function TarifVisualizer({ results, forms, assessment }: { results: Record<LegalForm, Result>; forms: LegalForm[]; assessment: Assessment }) {
  const joint = assessment === 'joint';
  const W = 520, H = 230, L = 44, R = 10, T = 10, B = 28;
  const X0 = 0, X1 = 300000;
  const X = (v: number) => L + ((Math.min(v, X1) - X0) / (X1 - X0)) * (W - L - R);
  const Y = (r: number) => T + (H - T - B) * (1 - r / 0.5);
  const step = 2000;
  const pts: { x: number; m: number; a: number }[] = [];
  for (let x = step; x <= X1; x += step) {
    const m = (estTarif(x + 500, joint, PARAMS_2026) - estTarif(x - 500, joint, PARAMS_2026)) / 1000;
    pts.push({ x, m, a: estTarif(x, joint, PARAMS_2026) / x });
  }
  const zoneEdges = PARAMS_2026.est.zones.map((z) => z.upTo).filter((u) => Number.isFinite(u) && u < X1).map((u) => (joint ? u * 2 : u));
  const markers = forms.map((f) => {
    const s = results[f].steps.find((st) => /^(zvE|Zu versteuerndes)/.test(st.label));
    const zvE = s?.amount ?? 0;
    const m = (estTarif(zvE + 500, joint, PARAMS_2026) - estTarif(Math.max(0, zvE - 500), joint, PARAMS_2026)) / (zvE >= 500 ? 1000 : 500 + zvE);
    const zone = (joint ? PARAMS_2026.est.zones.findIndex((z) => Math.floor(zvE / 2) <= z.upTo) : PARAMS_2026.est.zones.findIndex((z) => zvE <= z.upTo)) + 1;
    return { f, zvE, m, zone };
  });
  const path = (key: 'm' | 'a') => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p[key]).toFixed(1)}`).join('');
  return (
    <div>
      <ul className="tarif-notes">
        {markers.map((m) => (
          <li key={m.f}><i className="swatch" style={{ background: FORM_COLOR[m.f] }} aria-hidden /> <strong>{FORM_LABEL[m.f]}:</strong> zvE {formatEur(m.zvE)} je Person liegt in Zone {m.zone}, Grenzsteuersatz {formatPercent(m.m)}.</li>
        ))}
      </ul>
      <figure className="chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Einkommensteuertarif: Grenz- und Durchschnittssteuersatz">
          {[0, 0.1, 0.2, 0.3, 0.4, 0.5].map((r) => <g key={r}><line x1={L} x2={W - R} y1={Y(r)} y2={Y(r)} style={{ stroke: 'var(--chart-grid)' }} /><text x={L - 5} y={Y(r) + 4} textAnchor="end" className="axis">{Math.round(r * 100)} %</text></g>)}
          {[0, 100000, 200000, 300000].map((x) => <text key={x} x={X(x)} y={H - 8} textAnchor={x === 0 ? 'start' : x === X1 ? 'end' : 'middle'} className="axis">{x / 1000} Tsd. €</text>)}
          {zoneEdges.map((u) => <line key={u} x1={X(u)} x2={X(u)} y1={T} y2={H - B} className="refline" />)}
          <path d={path('m')} fill="none" style={{ stroke: 'var(--tax-est)' }} strokeWidth={2} />
          <path d={path('a')} fill="none" style={{ stroke: 'var(--tax-soli)' }} strokeWidth={2} strokeDasharray="5 3" />
          {markers.map((m) => <g key={m.f}><line x1={X(m.zvE)} x2={X(m.zvE)} y1={T} y2={H - B} style={{ stroke: FORM_COLOR[m.f] }} strokeWidth={2} /><circle cx={X(m.zvE)} cy={Y(m.m)} r={4} style={{ fill: FORM_COLOR[m.f] }} /></g>)}
        </svg>
        <figcaption className="chart-legend">
          <span><i className="swatch" style={{ background: 'var(--tax-est)' }} aria-hidden />Grenzsteuersatz</span>
          <span><i className="swatch" style={{ background: 'var(--tax-soli)' }} aria-hidden />Durchschnittssteuersatz</span>
          <span>Senkrechte Linien: Zonengrenzen {joint ? '(Splitting: doppelte Beträge)' : ''}</span>
        </figcaption>
      </figure>
      <p className="hint">Progression: Je höher das Einkommen, desto höher der Satz auf jeden weiteren Euro. Zwei Gründer:innen mit halbem Gewinn bleiben in niedrigeren Zonen; Gehalt und Dividende verteilen das Einkommen auf Gesellschafts- und Personenebene.</p>
    </div>
  );
}
