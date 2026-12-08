import { compareAll } from '../rechtsform';
import { CalculatorRegistry, defaultRegistry } from '../calculators';
import type { CalcContext, Inputs, TaxParams } from '../types';

let gmbhOnly: CalculatorRegistry | null = null;
const registry = () => (gmbhOnly ??= new CalculatorRegistry().register(defaultRegistry.get('GMBH')!));

export interface SalaryOptimum { salary: number; total: number }

/**
 * Searches the per-founder GF salary that minimizes the GmbH group tax.
 * fine = true: 500 EUR grid + 10 EUR refinement (used by the measure); false: coarse grid for series (break-even).
 */
export function salaryCapFor(i: Inputs, params: TaxParams, limit: 'faustregel' | 'none' = 'faustregel'): number {
  const N = Math.max(1, i.founders);
  const share = limit === 'faustregel' ? params.heuristics.gfSalaryShare.value : 1;
  // an explicit salaryCap overrides both modes
  return i.salaryCap > 0 ? Math.min(i.profit / N, i.salaryCap) : (i.profit * share) / N;
}

export function optimizeSalary(i: Inputs, params: TaxParams, ctx?: CalcContext, fine = true, limit: 'faustregel' | 'none' = 'faustregel'): SalaryOptimum {
  const N = Math.max(1, i.founders);
  void N;
  const cap = salaryCapFor(i, params, limit);
  const tot = (s: number) => compareAll({ ...i, gfSalary: s }, params, { ...ctx, lean: true }, registry()).GMBH.totalTax;
  let best = 0, bestT = tot(0);
  const consider = (s: number) => { if (s < 0 || s > cap + 1e-9) return; const t = tot(s); if (t < bestT - 1e-9) { bestT = t; best = s; } };
  const coarse = fine ? 500 : Math.max(500, Math.ceil(cap / 14 / 500) * 500);
  for (let s = coarse; s <= cap; s += coarse) consider(s);
  consider(cap);
  const c0 = best, fineStep = fine ? 10 : Math.max(10, Math.round(coarse / 10 / 10) * 10);
  for (let s = Math.max(0, c0 - coarse); s <= c0 + coarse; s += fineStep) consider(s);
  return { salary: best, total: bestT };
}
