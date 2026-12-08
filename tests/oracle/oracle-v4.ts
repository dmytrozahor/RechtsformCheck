/**
 * Oracle for SPEC §9.6 (Finanzierung & Gewinnverwendung). Independent of src/. Single-year (2026) values.
 * Assumptions made explicit (spec leaves them open) so the differential tests can state them:
 *  - Gesellschafterdarlehen interest is a Betriebsausgabe of the GmbH; shareholder stake = 1/N (N <= 10 => >= 10 % => tariff taxation, no Sparer-Pauschbetrag).
 *  - §8 Nr. 1 GewStG: Hinzurechnung = 25 % x max(0, total financing interest - 200 000).
 *  - Equity comparison case: the same capital as Eigenkapital produces no interest; profit unchanged (pure tax comparison).
 *  - §34a: rate 28.25 % + Soli 5.5 % (2026); Nachversteuerungsbetrag = T - 28.25 % T - Soli; later withdrawal taxed 25 % + 5.5 % Soli.
 */
import { est, soliOnEst, messbetrag, gewst, oracleEuGewerbe, oracleFreiberufler } from './oracle.ts';
import type { OInputsV2 } from './oracle-v2.ts';

export const HINZUR_FREIBETRAG = 200000;

export interface GmbhFin { totalTax: number; companyTax: number; personalTax: number; gewst: number; hinzurechnung: number; interestPaid: number; after: number }

/** GmbH group (N founders) financed with a Gesellschafterdarlehen of `loan` at `rate` (rate=0 or loan=0 => base case). */
export function gmbhWithShareholderLoan(i: OInputsV2, loan: number, rate: number): GmbhFin {
  const n = i.founders;
  const interest = loan * rate;
  const pasBefore = Math.max(0, i.profit - n * i.gfSalary);
  const pas = Math.max(0, pasBefore - interest);
  const hinz = 0.25 * Math.max(0, interest - HINZUR_FREIBETRAG);
  const g = gewst(messbetrag(pas + hinz, 0), i.hebesatz);
  const kst = 0.15 * pas, soliKst = 0.055 * kst;
  const after = pas - g - kst - soliKst;
  const divEach = (after * i.payoutRatio) / n;
  const interestEach = interest / n;
  const base = Math.max(0, Math.max(0, i.gfSalary - 1230) + i.otherIncome - i.deductions);
  const spb = i.assessment === 'joint' ? 2000 : 1000;
  const stake = 1 / n;
  const loanTariff = stake >= 0.10;
  // interest income: tariff (added to zvE) if stake >= 10 %, else 25 % Abgeltung (with Sparer-Pauschbetrag shared with dividends)
  const personal = (method: 'abgeltung' | 'teileinkuenfte') => {
    const zvE = base + (loanTariff ? interestEach : 0) + (method === 'teileinkuenfte' ? 0.6 * divEach : 0);
    const e = est(zvE, i.assessment), s = soliOnEst(e, i.assessment);
    let cap = 0;
    if (method === 'abgeltung') cap += 0.25 * Math.max(0, divEach + (loanTariff ? 0 : interestEach) - spb);
    else if (!loanTariff) cap += 0.25 * Math.max(0, interestEach - spb);
    return e + s + 1.055 * cap;
  };
  const p = i.dividendMethod === 'abgeltung' ? personal('abgeltung') : i.dividendMethod === 'teileinkuenfte' ? personal('teileinkuenfte') : Math.min(personal('abgeltung'), personal('teileinkuenfte'));
  const companyTax = g + kst + soliKst;
  return { totalTax: companyTax + n * p, companyTax, personalTax: n * p, gewst: g, hinzurechnung: hinz, interestPaid: interest, after };
}

/** Equity case: the same capital as Eigenkapital (no interest). */
export const gmbhEquityCase = (i: OInputsV2): GmbhFin => gmbhWithShareholderLoan(i, 0, 0);

/** Bankdarlehen: interest deductible (GewSt Hinzurechnung as above); no personal effect. Returns after-tax cost of debt r(1-s) with s = effective saving / interest. */
export function bankLoanGmbh(i: OInputsV2, loan: number, rate: number) {
  const interest = loan * rate;
  const n = i.founders;
  const calc = (intr: number) => {
    const pas = Math.max(0, i.profit - n * i.gfSalary - intr);
    const hinz = 0.25 * Math.max(0, intr - HINZUR_FREIBETRAG);
    const g = gewst(messbetrag(pas + hinz, 0), i.hebesatz);
    const kst = 0.15 * pas;
    return g + kst * 1.055;
  };
  const saving = calc(0) - calc(interest);
  const s = interest > 0 ? saving / interest : 0;
  return { interest, companyTaxSaving: saving, marginalCompanyRate: s, afterTaxCostRate: rate * (1 - s), afterTaxCost: interest - saving };
}
/** Nominal marginal company tax rate for a GmbH below the Hinzurechnung Freibetrag: KSt 15 % x 1.055 + 3.5 % x Hebesatz (if Gewerbeertrag stays positive). */
export const gmbhMarginalCompanyRate = (hebesatz: number) => 0.15 * 1.055 + 0.035 * hebesatz / 100;

/** Bank loan for EU_GEWERBE: after-tax cost via recomputation of total tax (interest reduces profit; Hinzurechnung 25 % above 200 000). */
export function bankLoanEu(i: OInputsV2, loan: number, rate: number, freiberuf = false) {
  const interest = loan * rate;
  const f = (p: number) => (freiberuf ? oracleFreiberufler({ ...i, profit: p }) : oracleEuGewerbe({ ...i, profit: p })).totalTax;
  const saving = f(i.profit) - f(Math.max(0, i.profit - interest));
  return { interest, saving, afterTaxCost: interest - saving, marginalRate: interest > 0 ? saving / interest : 0 };
}

/** Schütt-aus-Hol-zurück: distribute 100 % then re-contribute as equity => this-year tax vs retention (payout 0). Extra tax >= 0 always. */
export function schuettAusHolZurueck(i: OInputsV2, oracleGmbh: (i: OInputsV2) => { totalTax: number }) {
  const full = oracleGmbh({ ...i, payoutRatio: 1 }).totalTax, retained = oracleGmbh({ ...i, payoutRatio: 0 }).totalTax;
  return { extraTax: full - retained, full, retained };
}

/** §34a rate by Veranlagungszeitraum (law, confirmed in SPEC §9.6): 28.25 % to 2027, 27 % 2028/29, 26 % 2030/31, 25 % from 2032. */
export const rate34a = (year: number) => (year <= 2027 ? 0.2825 : year <= 2029 ? 0.27 : year <= 2031 ? 0.26 : 0.25);

/** §34a: tax on the retained amount T at the year's rate + Soli; later withdrawal: Nachversteuerung 25 % + Soli on (T - tax - Soli). */
export function par34a(T: number, year = 2026) {
  const r = rate34a(year);
  const tax = r * T, soli = 0.055 * tax, after = T - tax - soli;
  const nach = 0.25 * after, nachSoli = 0.055 * nach;
  return { nowTax: tax + soli, afterTaxRetained: after, nachversteuerung: nach + nachSoli, totalWithNachversteuerung: tax + soli + nach + nachSoli, effectiveTotalRate: (tax + soli + nach + nachSoli) / T };
}
/** Break-even marginal rate: the (Soli-inclusive) tariff rate m at which normal taxation of T equals the 34a tax now. */
export const par34aBreakEvenMarginalRate = (year = 2026) => rate34a(year) * 1.055; // now-tax rate of 34a; normal tariff is cheaper this year below this rate

/* ------------------------------------------------------------------------------------------------
 * End-wealth model (round 4): Barwert of the owners' after-tax END WEALTH for Gewinnverwendung.
 * Independent of src/. Assumptions stated explicitly (the spec does not fix them):
 *  - Timeline: cash of year t arrives at time t (t = 0 is 2026); a balance earns its return from t to t+1.
 *  - Payout part: dividend taxed with Abgeltung (25 % + 5.5 % Soli, Sparer-Pauschbetrag once per year, shared with private
 *    returns of that year); net cash is reinvested privately at privateReturn; the yield is taxed with Abgeltung + Soli.
 *  - Retained part: earns retainedReturn p.a.; taxed at company level at tauC = KSt(year) x 1.055 [+ 3.5 % x Hebesatz if gewstOnReturns].
 *  - Horizon end: all retained profit is distributed in the last year (taxed as dividend together with that year's capital income).
 *  - Salary (gfSalary per founder) is paid out and taxed with the tariff every year; its net cash is part of the wealth.
 *  - Barwert = wealth_end / (1+i)^(H-1)  (same time convention as the tax NPV: year t discounted by (1+i)^t).
 * ---------------------------------------------------------------------------------------------- */
import { oracleGmbhGroup } from './oracle-v2.ts';
import { kstRateForYear } from './oracle-v3.ts';

export interface WealthOpts { privateReturn: number; retainedReturn: number; discount: number; gewstOnReturns?: boolean; growth?: number; distributeAtEnd?: boolean }
export interface Wealth { wealth: number; barwert: number; cumTax: number; privatePool: number; retainedPool: number; finalDistributionTax: number }

export function oracleEndWealth(i: OInputsV2, H: number, o: WealthOpts): Wealth {
  const n = i.founders, spb = i.assessment === 'joint' ? 2000 : 1000;
  const g = o.growth ?? 0;
  let P = 0, R = 0, cumTax = 0, finalTax = 0;
  for (let t = 0; t < H; t++) {
    const year = 2026 + t;
    const kst = kstRateForYear(year);
    const profit = i.profit * Math.pow(1 + g, t);
    const pas = Math.max(0, profit - n * i.gfSalary);
    const gw = gewst(messbetrag(pas, 0), i.hebesatz);
    const kstAmt = kst * pas, soliK = 0.055 * kstAmt;
    const after = pas - gw - kstAmt - soliK;
    const div = after * i.payoutRatio, retainedAdd = after - div;
    // balances' returns from t-1 to t
    const yPriv = P * o.privateReturn;
    const yRet = R * o.retainedReturn;
    const tauC = kst * 1.055 + (o.gewstOnReturns ? 0.035 * i.hebesatz / 100 : 0);
    const retTaxCompany = tauC * yRet;
    R = R + yRet - retTaxCompany + retainedAdd;
    const last = t === H - 1 && H > 1 && (o.distributeAtEnd ?? true); // SPEC §9.5: horizon 1 = single-year, no final distribution
    const divTotal = div + (last ? R : 0);
    const base = Math.max(0, Math.max(0, i.gfSalary - 1230) + i.otherIncome - i.deductions);
    const eS = est(base, i.assessment), sS = soliOnEst(eS, i.assessment);
    const divEach = divTotal / n, yEach = yPriv / n;
    const capTax = 1.055 * 0.25 * Math.max(0, divEach + yEach - spb);
    const capTaxNoReturn = 1.055 * 0.25 * Math.max(0, divEach - spb);
    const personal = n * (eS + sS + capTax);
    const cash = n * i.gfSalary + divTotal - personal;
    P = P + yPriv + cash - 0; // yield net of its tax is included via 'personal' (capTax covers dividend + yield)
    if (last) { finalTax = n * (1.055 * 0.25 * Math.max(0, (div + R) / n + yEach - spb) - 1.055 * 0.25 * Math.max(0, div / n + yEach - spb)); R = 0; }
    cumTax += gw + kstAmt + soliK + retTaxCompany + personal;
    void capTaxNoReturn;
  }
  return { wealth: P + R, barwert: (P + R) / Math.pow(1 + o.discount, H - 1), cumTax, privatePool: P, retainedPool: R, finalDistributionTax: finalTax };
}
/** Schütt-aus-Hol-zurück (all profit distributed, net cash re-contributed into the company, returns taxed at company level; only the GAINS are distributed at the end). */
export function oracleSahzWealth(i: OInputsV2, H: number, o: WealthOpts): number {
  const n = i.founders, spb = i.assessment === 'joint' ? 2000 : 1000;
  let S = 0, sumCash = 0, lastDiv = 0;
  for (let t = 0; t < H; t++) {
    const year = 2026 + t, kst = kstRateForYear(year);
    const pas = Math.max(0, i.profit * Math.pow(1 + (o.growth ?? 0), t) - n * i.gfSalary);
    const gw = gewst(messbetrag(pas, 0), i.hebesatz);
    const after = pas - gw - kst * pas * 1.055;
    const div = after; // full distribution
    const base = Math.max(0, Math.max(0, i.gfSalary - 1230) + i.otherIncome - i.deductions);
    const personal = n * (est(base, i.assessment) + soliOnEst(est(base, i.assessment), i.assessment) + 1.055 * 0.25 * Math.max(0, div / n - spb));
    const cash = n * i.gfSalary + div - personal;
    const tauC = kst * 1.055 + (o.gewstOnReturns ? 0.035 * i.hebesatz / 100 : 0);
    S += S * o.retainedReturn * (1 - tauC) + cash;
    sumCash += cash; lastDiv = div;
  }
  const gains = Math.max(0, S - sumCash);
  const finalTax = H > 1 && (o.distributeAtEnd ?? true) ? n * 1.055 * 0.25 * (Math.max(0, (lastDiv + gains) / n - spb) - Math.max(0, lastDiv / n - spb)) : 0;
  return S - finalTax;
}
export const tauPrivate = 1.055 * 0.25;
export const tauCompany = (year: number, hebesatz: number, gewstOnReturns: boolean) => kstRateForYear(year) * 1.055 + (gewstOnReturns ? 0.035 * hebesatz / 100 : 0);
