import type { TaxParams } from './types';

/** SolZG §3 Abs. 3: Freigrenze + Milderungszone, auf die festgesetzte ESt. */
export function soliOnEst(est: number, joint: boolean, p: TaxParams): number {
  const fg = joint ? p.soli.freigrenzeJoint : p.soli.freigrenzeSingle;
  if (est <= fg) return 0;
  return Math.min(p.soli.rate * est, p.soli.milderung * (est - fg));
}

/** Soli auf KSt oder Abgeltungsteuer: flat, keine Freigrenze. */
export function soliFlat(base: number, p: TaxParams): number {
  return Math.max(0, base) * p.soli.rate;
}
