/**
 * Independent reference implementation ("oracle") of SPEC §3 (VZ 2026).
 * Written only from SPEC.md. No imports from src/. Plain functions, no abstractions.
 * Values are NOT rounded to cents (only where the law rounds: floors on zvE, ESt, Gewerbeertrag).
 */

export type OForm = 'EU_GEWERBE' | 'EU_FREIBERUF' | 'PERSG' | 'GMBH';
export type OMethod = 'auto' | 'abgeltung' | 'teileinkuenfte';

export interface OInputs {
  profit: number;
  hebesatz: number;
  assessment: 'single' | 'joint';
  otherIncome: number;
  deductions: number;
  partners: number;
  gfSalary: number;
  payoutRatio: number;
  dividendMethod: OMethod;
}

export const defaultInputs: OInputs = {
  profit: 80000, hebesatz: 450, assessment: 'single', otherIncome: 0, deductions: 0,
  partners: 2, gfSalary: 0, payoutRatio: 1, dividendMethod: 'auto',
};

export interface OResult {
  form: OForm;
  gewst: number; est: number; soliEst: number; kst: number; soliKst: number;
  abgeltung: number; soliAbgeltung: number; par35Credit: number;
  totalTax: number; effectiveRate: number; netToOwner: number; retainedInCompany: number;
  dividend: number; chosenMethod?: 'abgeltung' | 'teileinkuenfte';
  messbetrag: number; estBeforeCredit: number;
}

/** §3.1 Grundtarif */
export function estGrund(zvE: number): number {
  const x = Math.floor(Math.max(0, zvE));
  let t: number;
  if (x <= 12348) t = 0;
  else if (x <= 17799) { const y = (x - 12348) / 10000; t = (914.51 * y + 1400) * y; }
  else if (x <= 69878) { const z = (x - 17799) / 10000; t = (173.10 * z + 2397) * z + 1034.87; }
  else if (x <= 277825) t = 0.42 * x - 11135.63;
  else t = 0.45 * x - 19470.38;
  return Math.floor(t);
}

/** §32a Abs.5 Splitting */
export function estSplitting(zvE: number): number {
  return 2 * estGrund(Math.floor(Math.max(0, zvE) / 2));
}

export function est(zvE: number, assessment: 'single' | 'joint'): number {
  return assessment === 'joint' ? estSplitting(zvE) : estGrund(zvE);
}

/** §3.2 Soli on ESt */
export function soliOnEst(estAmount: number, assessment: 'single' | 'joint'): number {
  const f = assessment === 'joint' ? 40700 : 20350;
  if (estAmount <= f) return 0;
  return Math.min(0.055 * estAmount, 0.119 * (estAmount - f));
}

/** §3.3 */
export function messbetrag(gewerbeertrag: number, freibetrag: number): number {
  const base = Math.max(0, Math.floor((gewerbeertrag - freibetrag) / 100) * 100);
  return 0.035 * base;
}
export function gewst(mb: number, hebesatz: number): number { return (mb * hebesatz) / 100; }

function mk(form: OForm): OResult {
  return { form, gewst: 0, est: 0, soliEst: 0, kst: 0, soliKst: 0, abgeltung: 0, soliAbgeltung: 0,
    par35Credit: 0, totalTax: 0, effectiveRate: 0, netToOwner: 0, retainedInCompany: 0, dividend: 0,
    messbetrag: 0, estBeforeCredit: 0 };
}
function finish(r: OResult, profit: number): OResult {
  r.totalTax = r.gewst + r.est + r.soliEst + r.kst + r.soliKst + r.abgeltung + r.soliAbgeltung;
  r.effectiveRate = profit > 0 ? r.totalTax / profit : 0;
  return r;
}

/** §3.4/3.5 EU gewerblich (also used per partner for PERSG) */
function gewerblichOwner(share: number, gewstShare: number, mbShare: number, i: OInputs) {
  const zvE = Math.max(0, share + i.otherIncome - i.deductions);
  const estBefore = est(zvE, i.assessment);
  const summe = share + i.otherIncome;
  const cap = summe > 0 ? estBefore * (share / summe) : 0;
  const credit = Math.max(0, Math.min(4 * mbShare, gewstShare, cap));
  const estAfter = estBefore - credit;
  const soli = soliOnEst(estAfter, i.assessment);
  return { estBefore, credit, estAfter, soli };
}

export function oracleEuGewerbe(i: OInputs): OResult {
  const r = mk('EU_GEWERBE');
  const mb = messbetrag(i.profit, 24500);
  r.messbetrag = mb;
  r.gewst = gewst(mb, i.hebesatz);
  const o = gewerblichOwner(i.profit, r.gewst, mb, i);
  r.estBeforeCredit = o.estBefore; r.par35Credit = o.credit; r.est = o.estAfter; r.soliEst = o.soli;
  finish(r, i.profit);
  r.netToOwner = i.profit - r.totalTax;
  return r;
}

export function oracleFreiberufler(i: OInputs): OResult {
  const r = mk('EU_FREIBERUF');
  const zvE = Math.max(0, i.profit + i.otherIncome - i.deductions);
  r.est = est(zvE, i.assessment); r.estBeforeCredit = r.est;
  r.soliEst = soliOnEst(r.est, i.assessment);
  finish(r, i.profit);
  r.netToOwner = i.profit - r.totalTax;
  return r;
}

export function oraclePersG(i: OInputs): OResult {
  const r = mk('PERSG');
  const n = i.partners;
  const mb = messbetrag(i.profit, 24500);
  r.messbetrag = mb;
  const g = gewst(mb, i.hebesatz);
  const o = gewerblichOwner(i.profit / n, g / n, mb / n, i);
  r.gewst = g;
  r.estBeforeCredit = o.estBefore * n; r.par35Credit = o.credit * n; r.est = o.estAfter * n; r.soliEst = o.soli * n;
  finish(r, i.profit);
  r.netToOwner = i.profit - r.totalTax;
  return r;
}

export function oracleGmbh(i: OInputs): OResult {
  const r = mk('GMBH');
  const pas = Math.max(0, i.profit - i.gfSalary);
  const mb = messbetrag(pas, 0);
  r.messbetrag = mb;
  r.gewst = gewst(mb, i.hebesatz);
  r.kst = 0.15 * pas;
  r.soliKst = 0.055 * r.kst;
  const after = pas - r.gewst - r.kst - r.soliKst;
  const div = after * i.payoutRatio;
  r.dividend = div;
  r.retainedInCompany = after - div;
  const salaryIncome = Math.max(0, i.gfSalary - 1230);
  const base = Math.max(0, salaryIncome + i.otherIncome - i.deductions);
  const spb = i.assessment === 'joint' ? 2000 : 1000;

  const abg = () => {
    const e = est(base, i.assessment);
    const s = soliOnEst(e, i.assessment);
    const a = 0.25 * Math.max(0, div - spb);
    const sa = 0.055 * a;
    return { e, s, a, sa, personal: e + s + a + sa };
  };
  const teil = () => {
    const e = est(base + 0.6 * div, i.assessment);
    const s = soliOnEst(e, i.assessment);
    return { e, s, a: 0, sa: 0, personal: e + s };
  };
  let pick: 'abgeltung' | 'teileinkuenfte';
  const A = abg(), T = teil();
  if (i.dividendMethod === 'abgeltung') pick = 'abgeltung';
  else if (i.dividendMethod === 'teileinkuenfte') pick = 'teileinkuenfte';
  else pick = A.personal <= T.personal ? 'abgeltung' : 'teileinkuenfte';
  const p = pick === 'abgeltung' ? A : T;
  r.chosenMethod = pick;
  r.est = p.e; r.soliEst = p.s; r.abgeltung = p.a; r.soliAbgeltung = p.sa;
  finish(r, i.profit);
  r.netToOwner = i.gfSalary + div - (r.est + r.soliEst + r.abgeltung + r.soliAbgeltung);
  return r;
}

export function oracleCompareAll(i: OInputs): Record<OForm, OResult> {
  return {
    EU_GEWERBE: oracleEuGewerbe(i),
    EU_FREIBERUF: oracleFreiberufler(i),
    PERSG: oraclePersG(i),
    GMBH: oracleGmbh(i),
  };
}

/** §3.8: first profit (linear interpolation) where GMBH total < EU_GEWERBE total, else null. */
export function oracleBreakEven(i: OInputs, range: [number, number] = [20000, 500000], step = 5000): number | null {
  let prev: { p: number; d: number } | null = null;
  for (let p = range[0]; p <= range[1]; p += step) {
    const all = oracleCompareAll({ ...i, profit: p });
    const d = all.GMBH.totalTax - all.EU_GEWERBE.totalTax; // negative => GmbH cheaper
    if (d < 0) {
      if (!prev) return p;
      return prev.p + (step * prev.d) / (prev.d - d);
    }
    prev = { p, d };
  }
  return null;
}
