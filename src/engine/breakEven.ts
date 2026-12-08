import { TaxParamsProvider } from './params';
import { compareAll } from './rechtsform';
import { optimizeSalary } from './optimizer/salary';
import type { Inputs, LegalForm, TaxParams } from './types';

export interface BreakEvenPoint { profit: number; totals: Record<LegalForm, number>; /** GmbH-Steuer mit optimiertem GF-Gehalt (nur bei optimized) */ gmbhOptimized?: number }
export interface BreakEvenResult {
  series: BreakEvenPoint[];
  /** Gewinn, ab dem die GmbH günstiger ist als EU_GEWERBE (interpoliert) */
  profit: number | null;
  status: 'found' | 'alreadyCheaper' | 'none';
  /** Break-even gegen die GmbH mit optimiertem GF-Gehalt (nur bei optimized = true) */
  optimized?: { profit: number | null; status: 'found' | 'alreadyCheaper' | 'none' };
}

function crossing(series: BreakEvenPoint[], diff: (p: BreakEvenPoint) => number) {
  if (series.length && diff(series[0]) < 0) return { profit: series[0].profit, status: 'alreadyCheaper' as const };
  for (let k = 1; k < series.length; k++) {
    const d0 = diff(series[k - 1]);
    const d1 = diff(series[k]);
    if (d0 >= 0 && d1 < 0) {
      const t = d0 / (d0 - d1);
      return { profit: series[k - 1].profit + t * (series[k].profit - series[k - 1].profit), status: 'found' as const };
    }
  }
  return { profit: null, status: 'none' as const };
}

export function breakEven(
  inputs: Inputs,
  range: [number, number] = [20000, 500000],
  step = 5000,
  p: TaxParams = TaxParamsProvider.default(),
  against: LegalForm = 'EU_GEWERBE',
  optimized = false,
): BreakEvenResult {
  const series: BreakEvenPoint[] = [];
  for (let profit = range[0]; profit <= range[1] + 1e-9; profit += step) {
    const r = compareAll({ ...inputs, profit }, p);
    series.push({
      profit,
      totals: {
        EU_GEWERBE: r.EU_GEWERBE.totalTax, EU_FREIBERUF: r.EU_FREIBERUF.totalTax,
        PERSG: r.PERSG.totalTax, GMBH: r.GMBH.totalTax,
      },
      ...(optimized ? { gmbhOptimized: Math.min(r.GMBH.totalTax, optimizeSalary({ ...inputs, profit }, p, undefined, false).total) } : {}),
    });
  }
  const cur = crossing(series, (pt) => pt.totals.GMBH - pt.totals[against]);
  return { series, ...cur, ...(optimized ? { optimized: crossing(series, (pt) => (pt.gmbhOptimized ?? pt.totals.GMBH) - pt.totals[against]) } : {}) };
}
