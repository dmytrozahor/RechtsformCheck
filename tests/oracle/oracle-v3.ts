/** Multi-year projection oracle (SPEC §9.5), independent of src/. Year index t = 0 is 2026. */
import { est, soliOnEst, messbetrag, gewst, oracleEuGewerbe, oracleFreiberufler, oraclePersG } from './oracle.ts';
import type { OInputsV2, FounderForm } from './oracle-v2.ts';

export const kstRateForYear = (year: number): number => (year <= 2027 ? 0.15 : year === 2028 ? 0.14 : year === 2029 ? 0.13 : year === 2030 ? 0.12 : year === 2031 ? 0.11 : 0.10);

export interface PlanInputs extends OInputsV2 {
  profitGrowth: number;   // fraction p.a. (0.03)
  discountRate: number;   // fraction p.a.
  investmentYear: number; // calendar year
  distributeAtEnd: boolean;
}
export const defaultPlan = (b: OInputsV2): PlanInputs => ({ ...b, profitGrowth: 0.03, discountRate: 0.05, investmentYear: 2027, distributeAtEnd: true });

/** GmbH group in one year with KSt rate; `extraDividend` = retained profits distributed in this year (final distribution). Returns tax and retained delta. */
export function gmbhYear(i: OInputsV2, kstRate: number, extraDividend = 0): { tax: number; retained: number } {
  const n = i.founders;
  const pas = Math.max(0, i.profit - n * i.gfSalary);
  const g = gewst(messbetrag(pas, 0), i.hebesatz);
  const kst = kstRate * pas, soliKst = 0.055 * kst;
  const after = pas - g - kst - soliKst;
  const div = after * i.payoutRatio;
  const divEach = (div + extraDividend) / n;
  const base = Math.max(0, Math.max(0, i.gfSalary - 1230) + i.otherIncome - i.deductions);
  const spb = i.assessment === 'joint' ? 2000 : 1000;
  const eA = est(base, i.assessment), pA = eA + soliOnEst(eA, i.assessment) + 1.055 * 0.25 * Math.max(0, divEach - spb);
  const eT = est(base + 0.6 * divEach, i.assessment), pT = eT + soliOnEst(eT, i.assessment);
  const p = i.dividendMethod === 'abgeltung' ? pA : i.dividendMethod === 'teileinkuenfte' ? pT : Math.min(pA, pT);
  return { tax: g + kst + soliKst + n * p, retained: after - div };
}

export interface YearRow { year: number; profit: number; tax: Partial<Record<FounderForm, number>> }
export interface Projection {
  years: YearRow[];
  cumulative: Partial<Record<FounderForm, number>>;
  npv: Partial<Record<FounderForm, number>>;
}

/**
 * profitDelta(t): profit adjustment in year index t (e.g. IAB: -D in year 0, +D in investment year).
 * Final distribution: all retained GmbH profits are distributed in the LAST year (added to that year's dividend), if distributeAtEnd.
 */
export function oracleProject(p: PlanInputs, horizonYears: number, profitDelta: (t: number) => number = () => 0): Projection {
  const years: YearRow[] = [];
  const cumulative: Projection['cumulative'] = {}, npv: Projection['npv'] = {};
  let retainedPool = 0;
  for (let t = 0; t < horizonYears; t++) {
    const year = 2026 + t;
    const profit = Math.max(0, p.profit * Math.pow(1 + p.profitGrowth, t) + profitDelta(t));
    const i: OInputsV2 = { ...p, profit };
    const tax: YearRow['tax'] = {};
    if (p.founders === 1) {
      tax.EU_GEWERBE = oracleEuGewerbe(i).totalTax;
      tax.EU_FREIBERUF = oracleFreiberufler(i).totalTax;
    } else {
      tax.PERSG = oraclePersG({ ...i, partners: p.founders }).totalTax;
      tax.PERSG_FREI = oracleFreiberufler({ ...i, profit: profit / p.founders }).totalTax * p.founders;
    }
    const last = t === horizonYears - 1;
    const g = gmbhYear(i, kstRateForYear(year), 0);
    let gTax = g.tax; retainedPool += g.retained;
    if (last && p.distributeAtEnd && retainedPool > 0) {
      const g2 = gmbhYear(i, kstRateForYear(year), retainedPool - g.retained); // pool excluding this year's retained, which is added below
      // this year's retained also gets distributed: total extra = retainedPool
      const g3 = gmbhYear(i, kstRateForYear(year), retainedPool);
      gTax = g3.tax; void g2;
    }
    tax.GMBH = gTax;
    years.push({ year, profit, tax });
    const df = Math.pow(1 + p.discountRate, t);
    for (const [k, v] of Object.entries(tax)) {
      (cumulative as any)[k] = ((cumulative as any)[k] ?? 0) + v;
      (npv as any)[k] = ((npv as any)[k] ?? 0) + v / df;
    }
  }
  return { years, cumulative, npv };
}

/** IAB profit shift: deduction D in year 0, Hinzurechnung D in the investment year. */
export function iabShift(D: number, investmentYear: number) { return (t: number) => (t === 0 ? -D : 0) + (2026 + t === investmentYear ? D : 0); }
