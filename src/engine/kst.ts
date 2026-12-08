import { soliFlat } from './soli';
import type { TaxParams } from './types';

export function calcKst(base: number, p: TaxParams): { kst: number; soli: number } {
  const kst = Math.max(0, base) * p.kst.rate;
  return { kst, soli: soliFlat(kst, p) };
}
