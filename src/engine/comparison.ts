import { TaxParamsProvider } from './params';
import { compareAll, cheapestForm } from './rechtsform';
import type { CalcContext, Inputs, LegalForm, Result, TaxParams } from './types';
import { tr } from '../i18n';
import { withLang } from '../i18n';

export interface Eligibility { forms: LegalForm[]; notices: string[] }

/** Which legal forms are a like-for-like choice for this founder group (SPEC §9.1). */
export function eligibleForms(i: Pick<Inputs, 'founders' | 'activity'>): Eligibility {
  const n = Math.max(1, Math.floor(i.founders || 1));
  if (n === 1) {
    return {
      forms: [i.activity === 'freiberuflich' ? 'EU_FREIBERUF' : 'EU_GEWERBE', 'GMBH'],
      notices: [tr('cmp.personengesellschaft_erst_ab_2_gesellschafter')],
    };
  }
  return { forms: ['PERSG', 'GMBH'], notices: [tr('cmp.einzelunternehmen_nur_bei_1_gruender')] };
}

export interface Comparison {
  results: Record<LegalForm, Result>;
  eligible: LegalForm[];
  notices: string[];
  cheapest: LegalForm;
}

export function analyze(inputs: Inputs, params: TaxParams = TaxParamsProvider.default(), ctx?: CalcContext): Comparison {
  return withLang(ctx?.msg?.lang, () => {
    const results = compareAll(inputs, params, ctx);
    const e = eligibleForms(inputs);
    return { results, eligible: e.forms, notices: e.notices, cheapest: cheapestForm(results, e.forms) };
  });
}
