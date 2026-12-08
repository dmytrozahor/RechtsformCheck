import { TaxParamsProvider } from './params';
import { defaultRegistry, EinzelunternehmenCalculator, FreiberuflerCalculator, GmbHCalculator, PersGCalculator } from './calculators';
import type { CalculatorRegistry } from './calculators';
import { LEGAL_FORMS } from './types';
import type { CalcContext, Inputs, LegalForm, Result, TaxParams } from './types';
import { withLang } from '../i18n';

export { sanitize } from './calculators/common';

/** Iterates the registry; adding a legal form never touches this function. */
export function compareAll(
  inputs: Inputs,
  params: TaxParams = TaxParamsProvider.default(),
  ctx?: CalcContext,
  registry: CalculatorRegistry = defaultRegistry,
): Record<LegalForm, Result> {
  return withLang(ctx?.msg?.lang, () => {
    const out = {} as Record<LegalForm, Result>;
    for (const c of registry.all()) out[c.id] = c.calculate(inputs, params, ctx);
    return out;
  });
}

const one = (c: { calculate: (i: Inputs, p: TaxParams, x?: CalcContext) => Result }) =>
  (i: Inputs, p: TaxParams = TaxParamsProvider.default(), ctx?: CalcContext) => c.calculate(i, p, ctx);
export const calcEinzelunternehmen = one(new EinzelunternehmenCalculator());
export const calcFreiberufler = one(new FreiberuflerCalculator());
export const calcPersG = one(new PersGCalculator());
export const calcGmbH = one(new GmbHCalculator());

export function cheapestForm(results: Record<LegalForm, Result>, eligible: LegalForm[] = LEGAL_FORMS): LegalForm {
  return eligible.reduce((best, f) => (results[f].totalTax < results[best].totalTax - 1e-9 ? f : best), eligible[0]);
}
