import { TaxParamsProvider } from './params';
import type { ParamsSource } from './params';
import { project, BASE_YEAR } from './projection';
import { gmbhExtraDividendTax } from './calculators/gmbh';
import { CalculatorRegistry, defaultRegistry } from './calculators';
import { compareAll } from './rechtsform';
import { sparerPauschbetrag } from './kapitalertrag';
import type { CalcContext, Inputs, LegalForm, Taxes, TaxParams } from './types';

/**
 * Owner's after-tax END WEALTH (SPEC §9.6, methodology: Thesaurierung vs. Ausschüttung mit Wiederanlage).
 * Differences between strategies are compared as wealth at the end of the horizon (discounted with the
 * Kalkulationszins like the tax cash flows: last year = exponent h-1). With all returns = 0 the wealth difference
 * equals the cumulative tax difference.
 */
export interface WealthAdvantage { advantage: number; npv: number }
export interface GmbhWealth {
  /** Thesaurierung: retained pool incl. returns minus tax on the final distribution */
  keep: number;
  /** Vollausschüttung, after-tax cash reinvested privately */
  distribute: number;
  /** Schütt-aus-Hol-zurück: distributed, taxed, re-contributed as equity (Einlagenkonto) */
  sahz: number;
}

const only = (f: LegalForm) => new CalculatorRegistry().register(defaultRegistry.get(f)!);
let gm: CalculatorRegistry | null = null;
const gmbhOnly = () => (gm ??= only('GMBH'));
const personal = (t: Taxes) => t.est + t.soliEst + t.abgeltung + t.soliAbgeltung;
const clampR = (v: number | undefined) => (Number.isFinite(v as number) ? Math.max(0, v as number) : 0);
export const privateReturnOf = (i: Inputs) => clampR(i.privateReturn ?? i.retainedReturn);

/** Tax on private capital income (Abgeltungsteuer + Soli) after the Sparer-Pauschbetrag still available this year. */
export function privateReturnTax(gross: number, pbLeft: number, p: TaxParams): number {
  return Math.max(0, gross - Math.max(0, pbLeft)) * p.kap.abgeltung * (1 + p.soli.rate);
}

export function gmbhWealth(
  inputs: Inputs, h: number, provider: ParamsSource = TaxParamsProvider, ctx?: CalcContext,
): GmbhWealth {
  const lean = { ...ctx, lean: true };
  const keepI: Inputs = { ...inputs, payoutRatio: 0 }, distI: Inputs = { ...inputs, payoutRatio: 1 };
  const K = project(keepI, h, provider, lean, {}, gmbhOnly()).byForm.GMBH;
  const D = project(distI, h, provider, lean, {}, gmbhOnly()).byForm.GMBH;
  const rp = privateReturnOf(inputs), rr = clampR(inputs.retainedReturn);
  const N = Math.max(1, Math.floor(inputs.founders));
  const keep = K.retainedSum - K.finalDistributionTax;

  let Q = 0, S = 0, sumN = 0;
  for (let k = 0; k < h; k++) {
    const y = BASE_YEAR + k, p = provider.forYear(y);
    const dr = D.yearly[k].result, kr = K.yearly[k].result;
    const dividend = dr.dividend ?? 0;
    const pd = personal(dr.taxes) - personal(kr.taxes);
    const cash = dividend - pd;
    const pbTotal = N * sparerPauschbetrag(inputs.assessment === 'joint', p);
    const pbLeft = pbTotal - (dr.dividendMethodUsed === 'abgeltung' ? Math.min(pbTotal, dividend) : 0);
    // private reinvestment of the after-tax dividend
    const gross = Q * rp;
    Q += gross - privateReturnTax(gross, pbLeft, p) + cash;
    // Schütt-aus-Hol-zurück: cash goes back into the company; returns are taxed at company level
    const sRate = p.kst.rate * (1 + p.soli.rate) + p.gewst.messzahl * Math.max(inputs.hebesatz, p.gewst.mindestHebesatz) / 100;
    const g2 = S * rr;
    S += g2 * (1 - sRate) + cash;
    sumN += cash;
  }
  const pLast = provider.forYear(BASE_YEAR + h - 1);
  const gains = Math.max(0, S - sumN);
  const finalTax = h > 1 && inputs.distributeAtEnd ? gmbhExtraDividendTax(distI, pLast, D.yearly[h - 1].result.dividend ?? 0, gains) : 0;
  return { keep, distribute: Q, sahz: S - finalTax };
}

export const discountAt = (inputs: Inputs, h: number) => Math.pow(1 + Math.max(0, inputs.discountRate || 0), h - 1);

/** §34a (EU/PersG): retained inside the business under §34a vs. taxed normally, withdrawn and invested privately. */
export function par34aWealth(
  inputs: Inputs, form: LegalForm, h: number, provider: ParamsSource = TaxParamsProvider, ctx?: CalcContext,
): { retain: number; withdraw: number } {
  const lean = { ...ctx, lean: true };
  const reg = only(form);
  const ret = Math.min(1, Math.max(0, inputs.retention34a));
  const g = Number.isFinite(inputs.profitGrowth) ? inputs.profitGrowth : 0;
  const rr = clampR(inputs.retainedReturn), rp = privateReturnOf(inputs);
  const N = Math.max(1, Math.floor(inputs.founders));
  let A = 0, B = 0, base = 0;
  let p = provider.forYear(BASE_YEAR);
  for (let k = 0; k < h; k++) {
    p = provider.forYear(BASE_YEAR + k);
    const profit = Math.max(0, inputs.profit * Math.pow(1 + g, k));
    const T = ret * profit;
    const t = (pr: number) => compareAll({ ...inputs, profit: pr }, p, lean, reg)[form].taxes;
    const t1 = t(profit), t0 = t(profit - T), tm = t(profit + 10000);
    const diff = personal(t1) - personal(t0);
    const now = p.par34a.rate * (1 + p.soli.rate) * T;
    const full = (x: { gewst: number; kst: number; soliKst: number } & Taxes) => x.gewst + personal(x) + x.kst + x.soliKst;
    const marginal = Math.min(0.6, Math.max(0, (full(tm) - full(t1)) / 10000));
    // business pool (§34a): returns taxed at the form's marginal rate
    A += A * rr * (1 - marginal) + (T - now);
    base += T - now;
    // Regeltarif, withdrawn, invested privately
    const pb = N * sparerPauschbetrag(inputs.assessment === 'joint', p);
    const gross = B * rp;
    B += gross - privateReturnTax(gross, pb, p) + (T - diff);
  }
  const nach = h > 1 && inputs.distributeAtEnd ? p.par34a.nachsteuer * (1 + p.soli.rate) * base : 0;
  return { retain: A - nach, withdraw: B };
}
