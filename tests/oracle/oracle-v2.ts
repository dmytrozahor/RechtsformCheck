/**
 * Oracle v0.2 (SPEC §9). Independent of src/. Extends oracle.ts with founders (N = 1..10),
 * GmbH with N founders, and a brute-force optimizer oracle. Written before reading the new engine code.
 */
import {
  est, soliOnEst, messbetrag, gewst, oracleEuGewerbe, oracleFreiberufler, oraclePersG, defaultInputs,
  type OInputs, type OResult,
} from './oracle.ts';

export interface OInputsV2 extends OInputs {
  founders: number;
  plannedInvestment: number; // IAB: bewegliche WG, next 3 years
  investmentAmount: number;  // degressive AfA: acquisition cost
  usefulLife: number;        // years
}
export const defaultV2: OInputsV2 = { ...defaultInputs, founders: 1, plannedInvestment: 0, investmentAmount: 0, usefulLife: 8 };

export interface GmbhGroup extends OResult {
  founders: number;
  perFounderPersonal: number; // ESt + Soli + Abgeltung + Soli of ONE founder
  companyTax: number;         // GewSt + KSt + Soli KSt
  perFounderNet: number;
}

/** GmbH with N equal founders; gfSalary is PER founder; dividends equal; personal inputs per founder. */
export function oracleGmbhGroup(i: OInputsV2): GmbhGroup {
  const n = i.founders;
  const pas = Math.max(0, i.profit - n * i.gfSalary);
  const mb = messbetrag(pas, 0);
  const g = gewst(mb, i.hebesatz);
  const kst = 0.15 * pas, soliKst = 0.055 * kst;
  const after = pas - g - kst - soliKst;
  const div = after * i.payoutRatio;
  const divEach = div / n;
  const salaryIncome = Math.max(0, i.gfSalary - 1230);
  const base = Math.max(0, salaryIncome + i.otherIncome - i.deductions);
  const spb = i.assessment === 'joint' ? 2000 : 1000;
  const abg = (() => {
    const e = est(base, i.assessment), s = soliOnEst(e, i.assessment);
    const a = 0.25 * Math.max(0, divEach - spb), sa = 0.055 * a;
    return { e, s, a, sa, p: e + s + a + sa };
  })();
  const teil = (() => {
    const e = est(base + 0.6 * divEach, i.assessment), s = soliOnEst(e, i.assessment);
    return { e, s, a: 0, sa: 0, p: e + s };
  })();
  const pick = i.dividendMethod === 'abgeltung' ? 'abgeltung' : i.dividendMethod === 'teileinkuenfte' ? 'teileinkuenfte' : (abg.p <= teil.p ? 'abgeltung' : 'teileinkuenfte');
  const p = pick === 'abgeltung' ? abg : teil;
  const companyTax = g + kst + soliKst;
  const total = companyTax + n * p.p;
  return {
    form: 'GMBH', founders: n, gewst: g, est: n * p.e, soliEst: n * p.s, kst, soliKst, abgeltung: n * p.a, soliAbgeltung: n * p.sa,
    par35Credit: 0, totalTax: total, effectiveRate: i.profit > 0 ? total / i.profit : 0,
    netToOwner: n * (i.gfSalary + divEach) - n * p.p, retainedInCompany: after - div, dividend: div, chosenMethod: pick,
    messbetrag: mb, estBeforeCredit: 0, perFounderPersonal: p.p, companyTax, perFounderNet: i.gfSalary + divEach - p.p,
  };
}

export type FounderForm = 'EU_GEWERBE' | 'EU_FREIBERUF' | 'PERSG' | 'PERSG_FREI' | 'GMBH';

/** Which forms exist for N founders, and their group totals. PERSG_FREI = freiberufliche PersG (no GewSt, ESt only per partner). */
export function oracleFounders(i: OInputsV2): Partial<Record<FounderForm, OResult>> {
  const n = i.founders;
  const out: Partial<Record<FounderForm, OResult>> = {};
  if (n === 1) {
    out.EU_GEWERBE = oracleEuGewerbe(i);
    out.EU_FREIBERUF = oracleFreiberufler(i);
  } else {
    out.PERSG = oraclePersG({ ...i, partners: n });
    // freiberuflich: per partner ESt on profit/n (+ personal inputs), no GewSt, no §35
    const per = oracleFreiberufler({ ...i, profit: i.profit / n });
    out.PERSG_FREI = { ...per, form: 'PERSG', est: per.est * n, soliEst: per.soliEst * n, totalTax: per.totalTax * n,
      netToOwner: i.profit - per.totalTax * n, effectiveRate: i.profit > 0 ? (per.totalTax * n) / i.profit : 0 };
  }
  out.GMBH = oracleGmbhGroup(i);
  return out;
}

/** Group total of GmbH for a given per-founder salary (helper for brute force). */
const gmbhTotal = (i: OInputsV2, salary: number) => oracleGmbhGroup({ ...i, gfSalary: salary }).totalTax;

/** Brute-force: min group total over gfSalary in [0, profit/N], grid step 100, then exact refinement step 1 around the optimum. */
export interface SalaryLimit { maxShare?: number; capPerFounder?: number } // maxShare: total GF pay <= share x profit (Faustregel 0.5); capPerFounder overrides when > 0
/** Per-founder upper bound of the salary search for a limit mode. */
export function salaryUpperBound(i: OInputsV2, lim: SalaryLimit = {}): number {
  let hi = i.profit / i.founders;
  if (lim.capPerFounder && lim.capPerFounder > 0) hi = Math.min(hi, lim.capPerFounder);
  else if (lim.maxShare !== undefined) hi = Math.min(hi, (lim.maxShare * i.profit) / i.founders);
  return Math.floor(hi);
}
export function bruteForceSalary(i: OInputsV2, lim: SalaryLimit = {}): { best100: number; salary100: number; best1: number; salary1: number; current: number; saving100: number; saving1: number } {
  const hi = salaryUpperBound(i, lim);
  let best100 = Infinity, salary100 = 0;
  for (let s = 0; s <= hi; s += 100) { const t = gmbhTotal(i, s); if (t < best100 - 1e-9) { best100 = t; salary100 = s; } }
  let best1 = best100, salary1 = salary100;
  for (let s = Math.max(0, salary100 - 100); s <= Math.min(hi, salary100 + 100); s++) { const t = gmbhTotal(i, s); if (t < best1 - 1e-9) { best1 = t; salary1 = s; } }
  const current = gmbhTotal(i, Math.min(i.gfSalary, hi));
  return { best100, salary100, best1, salary1, current, saving100: Math.max(0, current - best100), saving1: Math.max(0, current - best1) };
}

/** §9.3 IAB: deduction = min(50 % x planned, 200 000) only if profit <= 200 000 (Gewinngrenze, profit before IAB). */
export function iabDeduction(i: OInputsV2): number {
  if (i.profit > 200000) return 0;
  return Math.max(0, Math.min(0.5 * i.plannedInvestment, 200000));
}
/** Degressive AfA first-year extra deduction = max(0, min(30 %, 3/ND) x A - A/ND). */
export function degressiveAfaDiff(i: OInputsV2): number {
  if (i.usefulLife <= 0) return 0;
  return Math.max(0, Math.min(0.3, 3 / i.usefulLife) * i.investmentAmount - i.investmentAmount / i.usefulLife);
}

/** Totals of all applicable forms after reducing the profit by `reduction` (never below 0). */
export function totalsAfterProfitReduction(i: OInputsV2, reduction: number): Partial<Record<FounderForm, number>> {
  const r = oracleFounders({ ...i, profit: Math.max(0, i.profit - reduction) });
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v!.totalTax]));
}
export function profitMeasureSaving(i: OInputsV2, reduction: number): Partial<Record<FounderForm, number>> {
  const before = totalsAfterProfitReduction(i, 0), after = totalsAfterProfitReduction(i, reduction);
  return Object.fromEntries(Object.keys(before).map((k) => [k, (before as any)[k] - (after as any)[k]]));
}

export const PRESET_HEBESAETZE = { Karlsruhe: 450, 'Bad Schönborn': 360, 'Baden-Baden': 435, Mindesthebesatz: 200 } as const;
export function standortTable(i: OInputsV2): Record<string, Partial<Record<FounderForm, number>>> {
  const out: Record<string, Partial<Record<FounderForm, number>>> = {};
  for (const [name, h] of Object.entries(PRESET_HEBESAETZE)) {
    const r = oracleFounders({ ...i, hebesatz: h });
    out[name] = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v!.totalTax]));
  }
  return out;
}
/** Thesaurierung: GmbH group tax this year at payout 0 / user / 1. */
export function thesaurierungTable(i: OInputsV2) {
  return { zero: oracleGmbhGroup({ ...i, payoutRatio: 0 }).totalTax, user: oracleGmbhGroup(i).totalTax, full: oracleGmbhGroup({ ...i, payoutRatio: 1 }).totalTax };
}
/** Types per SPEC §9.3 table. */
export const MEASURE_TYPE: Record<string, 'dauerhaft' | 'Stundung'> = {
  'gmbh-salary-split': 'dauerhaft', 'dividend-method': 'dauerhaft', thesaurierung: 'Stundung', 'iab-7g': 'Stundung',
  'degressive-afa': 'Stundung', standort: 'dauerhaft', rechtsform: 'dauerhaft',
};
