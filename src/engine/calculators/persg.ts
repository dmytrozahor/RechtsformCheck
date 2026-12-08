import { sanitize } from './common';
import { calcOwners } from './einzel';
import type { CalcContext, Inputs, LegalForm, PersGOptions, TaxParams } from '../types';
import type { LegalFormCalculator } from './types';
import { tr } from '../../i18n';

/** OHG/GbR (gewerblich) or GbR/PartG (freiberuflich: no GewSt), equal split among `founders`. */
export class PersGCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'PERSG';
  get label(): string { return tr('pg.personengesellschaft'); }

  calculate(raw: Inputs, p: TaxParams, ctx?: CalcContext) {
    const { inputs: i } = sanitize(raw, p);
    const o: PersGOptions = i;
    const n = o.founders;
    return calcOwners(i, p, o.activity !== 'freiberuflich', n, 'PERSG', ctx);
  }
}
