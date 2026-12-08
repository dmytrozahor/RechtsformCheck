import { TaxParamsProvider } from './params';
import type { ParamsSource } from './params';
import { gmbhExtraDividendTax } from './calculators/gmbh';
import { compareAll } from './rechtsform';
import { eligibleForms } from './comparison';
import { defaultRegistry } from './calculators';
import type { CalculatorRegistry } from './calculators';
import { emptyTaxes } from './types';
import type { CalcContext, Inputs, LegalForm, Result, Taxes } from './types';

export const BASE_YEAR = 2026;

export interface YearRow { year: number; profit: number; kstRate: number; totalTax: number; discounted: number; result: Result }
export interface FormProjection {
  yearly: YearRow[];
  /** cumulative tax per year (incl. final-distribution tax in the last year) */
  cumulative: number[];
  total: number;
  /** Barwert: Σ tax_t / (1+i)^(t-2026) */
  npv: number;
  /** GMBH: tax on the final distribution of all retained profits (0 for other forms) */
  finalDistributionTax: number;
  retainedEnd: number;
  /** Σ taxes over the horizon by type (final-distribution tax not included) */
  taxes: Taxes;
  profitSum: number;
  netSum: number;
  retainedSum: number;
}
export interface Projection {
  horizon: number;
  years: number[];
  byForm: Record<LegalForm, FormProjection>;
  eligible: LegalForm[];
  /** first year in which cumulative GmbH tax is below the cheapest non-GmbH eligible form; null if never */
  breakEvenYear: number | null;
}

/**
 * Multi-year projection. profit_t = profit * (1+growth)^(t-2026) + deltas[t].
 * Horizon 1 reproduces the single-year comparison exactly (no final distribution).
 */
export function project(
  inputs: Inputs, horizonYears: number, provider: ParamsSource = TaxParamsProvider, ctx?: CalcContext,
  deltas: Record<number, number> = {}, registry: CalculatorRegistry = defaultRegistry,
): Projection {
  const h = Math.max(1, Math.floor(horizonYears));
  const g = Number.isFinite(inputs.profitGrowth) ? inputs.profitGrowth : 0;
  const rate = Number.isFinite(inputs.discountRate) ? Math.max(0, inputs.discountRate) : 0;
  const years = Array.from({ length: h }, (_, k) => BASE_YEAR + k);
  const forms = registry.ids();
  const byForm = {} as Record<LegalForm, FormProjection>;
  for (const f of forms) byForm[f] = { yearly: [], cumulative: [], total: 0, npv: 0, finalDistributionTax: 0, retainedEnd: 0, taxes: emptyTaxes(), profitSum: 0, netSum: 0, retainedSum: 0 };
  let lastInputs = inputs;
  let retainedAcc = 0; // GmbH: kumulierter thesaurierter Betrag (für retainedReturn)
  let lastParams = provider.forYear(BASE_YEAR);
  for (const y of years) {
    const p = provider.forYear(y);
    const profit = Math.max(0, inputs.profit * Math.pow(1 + g, y - BASE_YEAR) + (deltas[y] ?? 0));
    const inp = { ...inputs, profit };
    const res = compareAll(inp, p, ctx, registry);
    if (res.GMBH) {
      // Rendite auf thesaurierte Gewinne: auf Gesellschaftsebene besteuert (KSt + Soli + GewSt)
      const rr = Number.isFinite(inputs.retainedReturn) ? Math.max(0, inputs.retainedReturn) : 0;
      let tax = 0, net = 0;
      if (rr > 0 && retainedAcc > 0) {
        const s = p.kst.rate * (1 + p.soli.rate) + p.gewst.messzahl * Math.max(inputs.hebesatz, p.gewst.mindestHebesatz) / 100;
        const gross = retainedAcc * rr;
        tax = gross * s; net = gross - tax;
        const t = { ...res.GMBH.taxes };
        t.kst += gross * p.kst.rate; t.soliKst += gross * p.kst.rate * p.soli.rate; t.gewst += gross * p.gewst.messzahl * Math.max(inputs.hebesatz, p.gewst.mindestHebesatz) / 100;
        res.GMBH = { ...res.GMBH, taxes: t, totalTax: res.GMBH.totalTax + tax, retainedInCompany: res.GMBH.retainedInCompany + net };
      }
      retainedAcc += res.GMBH.retainedInCompany;
    }
    lastInputs = inp; lastParams = p;
    for (const f of forms) {
      const r = res[f];
      byForm[f].yearly.push({ year: y, profit, kstRate: p.kst.rate, totalTax: r.totalTax, discounted: r.totalTax / Math.pow(1 + rate, y - BASE_YEAR), result: r });
    }
  }
  const lastDiv = (r: Result) => r.dividend ?? 0;
  for (const f of forms) {
    const fp = byForm[f];
    if (f === 'GMBH') {
      fp.retainedEnd = fp.yearly.reduce((a, r) => a + r.result.retainedInCompany, 0);
      if (h > 1 && inputs.distributeAtEnd && fp.retainedEnd > 0) {
        fp.finalDistributionTax = gmbhExtraDividendTax(lastInputs, lastParams, lastDiv(fp.yearly[h - 1].result), fp.retainedEnd);
        fp.retainedEnd = 0;
      }
    }
    for (const r of fp.yearly) {
      for (const k of Object.keys(fp.taxes) as (keyof Taxes)[]) fp.taxes[k] += r.result.taxes[k];
      fp.profitSum += r.profit; fp.netSum += r.result.netToOwner; fp.retainedSum += r.result.retainedInCompany;
    }
    let acc = 0;
    fp.yearly.forEach((r, k) => {
      const extra = k === h - 1 ? fp.finalDistributionTax : 0;
      acc += r.totalTax + extra;
      fp.cumulative.push(acc);
      fp.npv += (r.totalTax + extra) / Math.pow(1 + rate, r.year - BASE_YEAR);
    });
    fp.total = acc;
  }
  const el = eligibleForms(inputs).forms;
  const others = el.filter((f) => f !== 'GMBH' && byForm[f]);
  let breakEvenYear: number | null = null;
  if (byForm.GMBH && others.length) {
    for (let k = 0; k < h; k++) {
      const best = Math.min(...others.map((f) => byForm[f].cumulative[k]));
      if (byForm.GMBH.cumulative[k] < best - 1e-9) { breakEvenYear = years[k]; break; }
    }
  }
  return { horizon: h, years, byForm, eligible: el, breakEvenYear };
}

export const HORIZON_YEARS = { short: 1, medium: 5, long: 10 } as const;
