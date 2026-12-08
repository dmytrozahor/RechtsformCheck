import { TaxParamsProvider } from '../params';
import type { ParamsSource } from '../params';
import { analyze } from '../comparison';
import { MeasureRegistry } from './registry';
import { ShareholderLoanMeasure, BankLoanMeasure, GewinnverwendungMeasure, SchuettAusHolZurueckMeasure, Par34aMeasure } from './financing';
import { SalarySplitMeasure, DividendMethodMeasure, ThesaurierungMeasure, IabMeasure, DegressiveAfaMeasure, StandortMeasure, RechtsformMeasure } from './measures';
import type { CalcContext, Inputs, TaxParams } from '../types';
import type { MeasureResult } from './types';
import { withLang } from '../../i18n';

export * from './types';
export * from './hints';
export { MeasureRegistry } from './registry';
export * from './measures';
export * from './financing';

export const defaultMeasureRegistry = new MeasureRegistry()
  .register(new SalarySplitMeasure())
  .register(new DividendMethodMeasure())
  .register(new ThesaurierungMeasure())
  .register(new IabMeasure())
  .register(new DegressiveAfaMeasure())
  .register(new StandortMeasure())
  .register(new RechtsformMeasure());

/** Finanzierung & Gewinnverwendung (SPEC §9.6): own registry, own card; same Measure strategy. */
export const financingMeasureRegistry = new MeasureRegistry()
  .register(new GewinnverwendungMeasure())
  .register(new ShareholderLoanMeasure())
  .register(new BankLoanMeasure())
  .register(new SchuettAusHolZurueckMeasure())
  .register(new Par34aMeasure());

/** Evaluates all applicable measures, sorted by this-year effect (descending). */
export function runOptimizer(
  inputs: Inputs, provider: ParamsSource = TaxParamsProvider, ctx?: CalcContext, registry: MeasureRegistry = defaultMeasureRegistry,
): MeasureResult[] {
  return withLang(ctx?.msg?.lang, () => {
    const params: TaxParams = provider.forYear(2026);
    const focus = analyze(inputs, params, ctx).cheapest;
    const out = registry.all().filter((m) => m.applies(inputs)).map((m) => m.evaluate(inputs, { params, provider, ctx, focus }));
    return out.sort((a, b) => b.effect - a.effect);
  });
}

/** Applies accepted measures: input overlay plus profit deltas per year. */
export interface AppliedMeasure { id: string; changes?: Partial<Inputs>; deltas?: Record<number, number> }
export function overlay(inputs: Inputs, applied: AppliedMeasure[]): { inputs: Inputs; deltas: Record<number, number> } {
  let out = { ...inputs };
  const deltas: Record<number, number> = {};
  for (const a of applied) {
    out = { ...out, ...(a.changes ?? {}) };
    for (const [y, v] of Object.entries(a.deltas ?? {})) deltas[+y] = (deltas[+y] ?? 0) + v;
  }
  return { inputs: out, deltas };
}
export * from './salary';
export * from './rank';

/** Evaluates the §9.6 comparisons (only those applicable to the inputs). */
export function runFinancing(inputs: Inputs, provider: ParamsSource = TaxParamsProvider, ctx?: CalcContext): MeasureResult[] {
  return runOptimizer(inputs, provider, ctx, financingMeasureRegistry);
}
