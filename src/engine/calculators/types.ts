import type { CalcContext, Inputs, LegalForm, Result, TaxParams } from '../types';

/** Strategy: one implementation per legal form. Must always return a complete Result. */
export interface LegalFormCalculator {
  readonly id: LegalForm;
  readonly label: string;
  calculate(inputs: Inputs, params: TaxParams, ctx?: CalcContext): Result;
}
