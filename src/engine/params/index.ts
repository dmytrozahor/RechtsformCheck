import type { TaxParams } from '../types';
import { PARAMS_2026 } from './2026';

/** KSt per law (Investitionssofortprogramm 2025): 15 % until 2027, then 14/13/12/11 %, 10 % from 2032. */
export function kstRateForYear(year: number): number {
  if (year <= 2027) return 0.15;
  const table: Record<number, number> = { 2028: 0.14, 2029: 0.13, 2030: 0.12, 2031: 0.11 };
  return table[year] ?? 0.10;
}

/** §34a Abs. 1 S. 1 EStG: Thesaurierungssteuersatz je Veranlagungszeitraum (Gesetz): 28,25 % bis 2027, 27 % 2028/29, 26 % 2030/31, 25 % ab 2032. */
export const PAR34A_STEPS: { from: number; rate: number }[] = [
  { from: 2026, rate: 0.2825 }, { from: 2028, rate: 0.27 }, { from: 2030, rate: 0.26 }, { from: 2032, rate: 0.25 },
];
export function rate34aForYear(year: number): number {
  let r = PAR34A_STEPS[0].rate;
  for (const s of PAR34A_STEPS) if (year >= s.from) r = s.rate;
  return r;
}

export interface ParamsSource { forYear(year: number): TaxParams }

/** Dependency inversion: consumers ask for a year, never import a concrete one. */
export class TaxParamsProvider {
  private static readonly registry = new Map<number, TaxParams>([[PARAMS_2026.year, PARAMS_2026]]);
  private static readonly derived = new Map<number, TaxParams>();
  static readonly defaultYear = 2026;

  static register(p: TaxParams): void { this.registry.set(p.year, p); this.derived.clear(); }
  static years(): number[] { return [...this.registry.keys()].sort(); }

  /**
   * Registered years are returned as is. Other years >= 2026 carry the 2026 values forward
   * (provenance 'assumption', no inflation adjustment) with the KSt rate per law.
   */
  static forYear(year: number): TaxParams {
    const reg = this.registry.get(year);
    if (reg) return reg;
    if (year < this.defaultYear) throw new Error(`Keine Steuerparameter für ${year} registriert`);
    let d = this.derived.get(year);
    if (!d) {
      const base = this.registry.get(this.defaultYear)!;
      d = { ...base, year, carriedFrom: base.year, kst: { rate: kstRateForYear(year) }, par34a: { ...base.par34a, rate: rate34aForYear(year) } };
      this.derived.set(year, d);
    }
    return d;
  }
  static default(): TaxParams { return this.forYear(this.defaultYear); }
}
