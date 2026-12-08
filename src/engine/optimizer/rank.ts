import type { LegalForm } from '../types';
import type { MeasureResult } from './types';

export interface RankedMeasure {
  m: MeasureResult;
  /** € this year: recommended total minus the cheapest total after applying the measure (> 0 only if it beats the recommendation) */
  vsRecommended: number;
  /** the measure makes a form cheapest that is not the currently recommended one */
  makesCheapest: boolean;
  recommended: LegalForm;
}

/**
 * Splits measures into "Top" (saving versus the CURRENTLY recommended option > 0) and "others"
 * (measures that only reduce the tax of a form that stays more expensive).
 */
export function rankMeasures(
  measures: MeasureResult[], totals: Partial<Record<LegalForm, number>>, eligible: LegalForm[], recommended: LegalForm,
): { top: RankedMeasure[]; others: RankedMeasure[] } {
  const rec = totals[recommended] ?? 0;
  const all = measures.filter((m) => !m.informational).map((m): RankedMeasure => {
    const after = Math.min(...eligible.map((f) => (f === m.form ? (totals[f] ?? 0) - m.effect : (totals[f] ?? 0))));
    const vs = rec - after;
    return { m, vsRecommended: vs, makesCheapest: vs > 0.5 && m.form !== recommended, recommended };
  });
  const top = all.filter((r) => r.vsRecommended > 0.5).sort((a, b) => b.vsRecommended - a.vsRecommended);
  const others = all.filter((r) => r.vsRecommended <= 0.5 && r.m.effect > 0.5).sort((a, b) => b.m.effect - a.m.effect);
  return { top, others };
}
