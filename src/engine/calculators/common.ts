import { emptyTaxes } from '../types';
import type { CalcContext, Expr, Fmt, Inputs, Provenance, Result, Step, TaxKey, Taxes, TaxParams } from '../types';
import { num } from '../expr';
import { e2, pc } from '../text';

/** Normalizes inputs (no negatives, Mindesthebesatz, founders 1..10) and returns warnings. */
export function sanitize(i: Inputs, p: TaxParams): { inputs: Inputs; warnings: string[] } {
  const warnings: string[] = [];
  let hebesatz = i.hebesatz;
  if (!(hebesatz >= p.gewst.mindestHebesatz)) {
    warnings.push(`Hebesatz unter dem Mindesthebesatz (§16 Abs. 4 GewStG): es wird mit ${p.gewst.mindestHebesatz} % gerechnet.`);
    hebesatz = p.gewst.mindestHebesatz;
  }
  const nn = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  const int = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.floor(Number.isFinite(v) ? v : lo)));
  return {
    warnings,
    inputs: {
      ...i,
      profit: nn(i.profit),
      hebesatz,
      otherIncome: nn(i.otherIncome),
      deductions: nn(i.deductions),
      founders: int(i.founders ?? 1, 1, 10),
      gfSalary: nn(i.gfSalary),
      shareholderLoanInterest: nn(i.shareholderLoanInterest ?? 0),
      bankInterest: nn(i.bankInterest ?? 0),
      payoutRatio: Math.min(1, Math.max(0, Number.isFinite(i.payoutRatio) ? i.payoutRatio : 1)),
    },
  };
}

export const provOf = (ctx: CalcContext | undefined, k: keyof Inputs): Provenance => ctx?.provenance?.[k] ?? 'user';

/** Expression-leaf builders bound to a TaxParams instance and a provenance context. */
export function leaves(p: TaxParams, ctx?: CalcContext) {
  const carried = p.carriedFrom !== undefined;
  return {
    /** statutory parameter; carried-over years use 'assumption', KSt rates stay 'law' */
    law: (v: number, label: string, lawRef: string, fmt: Fmt = 'eur', kst = false): Expr =>
      num(v, label, carried && !kst ? 'assumption' : 'law', { lawRef: carried && !kst ? undefined : lawRef, fmt }),
    calc: (v: number, label?: string, fmt: Fmt = 'eur'): Expr => num(v, label, 'calculated', { fmt }),
    inp: (k: keyof Inputs, v: number, label: string, fmt: Fmt = 'eur'): Expr => num(v, label, provOf(ctx, k), { fmt }),
    assume: (v: number, label: string, fmt: Fmt = 'eur'): Expr => num(v, label, 'assumption', { fmt }),
  };
}

export function finish(
  form: Result['form'], i: Inputs, steps: Step[], taxes: Taxes, warnings: string[],
  netToOwner: number, retained: number, rowNotes: Partial<Record<TaxKey, string>>,
  extra: Partial<Result> & { founders?: number; otherIncomeTotal?: number } = {},
): Result {
  const totalTax = taxes.gewst + taxes.est + taxes.soliEst + taxes.kst + taxes.soliKst + taxes.abgeltung + taxes.soliAbgeltung;
  const n = extra.founders ?? 1;
  const companyTax = taxes.gewst + taxes.kst + taxes.soliKst;
  const personalTotal = totalTax - companyTax;
  const founderRows = Array.from({ length: n }, () => ({ personalTax: personalTotal / n, net: netToOwner / n }));
  const { otherIncomeTotal, ...rest } = extra;
  const personalStart = /^(Gewinnanteil je|zvE|Zu versteuerndes|Einkünfte aus nichtselbst|Günstigerprüfung|Kapitalerträge|Abgeltungsteuer|Steuerpflichtiger Teil)/;
  let lvl: 'company' | 'personal' = 'company';
  for (const st of steps) {
    if (/^Steuerbelastung gesamt|^Belastung des/.test(st.label)) st.level = 'total';
    else { if (personalStart.test(st.label)) lvl = 'personal'; st.level = lvl; }
  }
  return {
    form, steps, taxes, totalTax,
    effectiveRate: i.profit > 0 ? totalTax / i.profit : 0,
    netToOwner, retainedInCompany: retained, warnings, info: [], rowNotes,
    founders: n, companyTax, founderRows, perFounder: { totalTax: totalTax / n, netToOwner: netToOwner / n },
    formulas: {
      effectiveRate: `Steuern ${e2(totalTax)} ÷ Gewinn ${e2(i.profit)} = ${pc(i.profit > 0 ? totalTax / i.profit : 0)}`,
      netToOwner: `Gewinn ${e2(i.profit)} + weitere Einkünfte ${e2(otherIncomeTotal ?? i.otherIncome)} − Steuern ${e2(totalTax)} = ${e2(netToOwner)}`,
      retainedInCompany: retained > 0 ? `Gewinn nach Steuern − Ausschüttung = ${e2(retained)}` : 'Nur bei der GmbH: einbehaltener Gewinn. Hier 0,00 €.',
    },
    ...rest,
  };
}

export { emptyTaxes };
