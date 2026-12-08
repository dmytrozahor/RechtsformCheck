import { e2, n0, nx, texNum } from './text';
import type { TaxParams } from './types';
import { tr } from '../i18n';

/** §32a Abs. 1 EStG Grundtarif. Input zvE (wird auf volle Euro abgerundet), Output ESt abgerundet. */
export function estGrund(zvE: number, p: TaxParams): number {
  return estGrundExplained(zvE, p).est;
}

export function estGrundExplained(zvE: number, p: TaxParams): { est: number; formula: string; zone: number; tex: string } {
  const x = Math.floor(Math.max(0, zvE));
  for (let idx = 0; idx < p.est.zones.length; idx++) {
    const z = p.est.zones[idx];
    if (x <= z.upTo) {
      let t = 0;
      let formula = tr('est.zve_grundfreibetrag_0', { x: n0(x), grundfreibetrag: n0(p.est.grundfreibetrag) });
      let sym = '0';
      let val = '0';
      if (z.kind === 'poly') {
        const u = (x - z.from) / 10000;
        t = (z.a * u + z.b) * u + z.c;
        formula = `y = (${n0(x)} − ${n0(z.from)}) ÷ 10.000 = ${nx(u)}; (${nx(z.a)} × y + ${nx(z.b)}) × y${z.c ? ` + ${nx(z.c)}` : ''} = ${e2(t)}`;
        sym = `(${texNum(nx(z.a))}\\,y + ${texNum(nx(z.b))})\\,y${z.c ? ` + ${texNum(nx(z.c))}` : ''},\\quad y=\\frac{x-${texNum(n0(z.from))}}{10\\,000}`;
        val = `(${texNum(nx(z.a))}\\cdot ${texNum(nx(u))} + ${texNum(nx(z.b))})\\cdot ${texNum(nx(u))}${z.c ? ` + ${texNum(nx(z.c))}` : ''}`;
      } else if (z.kind === 'linear') {
        t = z.rate * x - z.sub;
        formula = `${nx(z.rate)} × ${n0(x)} € − ${nx(z.sub)} € = ${e2(t)}`;
        sym = `${texNum(nx(z.rate))}\\,x - ${texNum(nx(z.sub))}`;
        val = `${texNum(nx(z.rate))}\\cdot ${texNum(n0(x))} - ${texNum(nx(z.sub))}`;
      }
      const est = Math.max(0, Math.floor(t + 1e-9));
      const tex = `\\begin{aligned}\\mathrm{ESt} &= ${sym} \\\\ &= ${val} \\\\ &= ${texNum(n0(est))}\\,\\text{EUR}\\end{aligned}`;
      return { est, formula: tr('est.abgerundet', { formula: formula, est: e2(est) }), zone: idx + 1, tex };
    }
  }
  return { est: 0, formula: '', zone: p.est.zones.length, tex: '0' };
}

/** §32a Abs. 5 EStG Splittingverfahren. */
export function estSplitting(zvE: number, p: TaxParams): number {
  return 2 * estGrund(Math.floor(Math.max(0, zvE) / 2), p);
}

export function estTarif(zvE: number, joint: boolean, p: TaxParams): number {
  return joint ? estSplitting(zvE, p) : estGrund(zvE, p);
}

export function estTarifExplained(zvE: number, joint: boolean, p: TaxParams): { est: number; formula: string; zone: number; tex: string } {
  if (!joint) return estGrundExplained(zvE, p);
  const half = Math.floor(Math.max(0, zvE) / 2);
  const g = estGrundExplained(half, p);
  return { est: 2 * g.est, zone: g.zone, tex: `\\mathrm{ESt}_{\\text{Splitting}} = 2\\cdot\\mathrm{ESt}\\left(\\tfrac{x}{2}\\right) = 2\\cdot ${texNum(n0(g.est))}\\,\\text{EUR} = ${texNum(n0(2 * g.est))}\\,\\text{EUR}`, formula: tr('est.splitting_2_est_2', { half: n0(half), formula: g.formula, est: e2(2 * g.est) }) };
}
