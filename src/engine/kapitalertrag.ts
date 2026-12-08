import { soliFlat } from './soli';
import type { TaxParams } from './types';

export function sparerPauschbetrag(joint: boolean, p: TaxParams): number {
  return joint ? p.kap.sparerPauschbetragJoint : p.kap.sparerPauschbetragSingle;
}

/** §32d Abs. 1 EStG */
export function calcAbgeltung(dividend: number, joint: boolean, p: TaxParams) {
  const pausch = sparerPauschbetrag(joint, p);
  const base = Math.max(0, dividend - pausch);
  const abg = base * p.kap.abgeltung;
  return { pausch, base, abg, soli: soliFlat(abg, p) };
}

/** §3 Nr. 40 EStG: steuerpflichtiger Anteil */
export const teileinkuenfteAnteil = (dividend: number, p: TaxParams) => dividend * p.kap.teileinkuenfte;
