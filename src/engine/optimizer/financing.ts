import { StepTrail } from '../StepTrail';
import { sub, mul, num } from '../expr';
import { compareAll as compareAllRaw } from '../rechtsform';
import { e2, pc } from '../text';
import { evalForm, build, only } from './measures';
import { HORIZON_YEARS, BASE_YEAR } from '../projection';
import { gmbhWealth, par34aWealth, discountAt, privateReturnOf } from '../wealth';
import type { Inputs, LegalForm } from '../types';
import type { Measure, MeasureContext, MeasureResult } from './types';
import { tr } from '../../i18n';

/** Finanzierung & Gewinnverwendung (SPEC §9.6). All measures are informational unless noted; they have their own card. */

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
export interface FinancingPlan { capital: number; loan: number; bank: number; equity: number; loanInterest: number; bankInterest: number }
export function financingPlan(i: Inputs): FinancingPlan {
  const capital = Math.max(0, Number.isFinite(i.capitalNeed) ? i.capitalNeed : 0);
  const ls = clamp01(i.loanShare), bs = Math.min(clamp01(i.bankShare), 1 - ls);
  const loan = capital * ls, bank = capital * bs;
  return { capital, loan, bank, equity: capital - loan - bank, loanInterest: loan * Math.max(0, i.loanInterestRate || 0), bankInterest: bank * Math.max(0, i.bankInterestRate || 0) };
}
const wealthOf = (i: Inputs, f: (h: number) => number) => {
  const w = (h: number) => { const a = f(h); return { advantage: a, npv: a / discountAt(i, h) }; };
  return { medium: w(HORIZON_YEARS.medium), long: w(HORIZON_YEARS.long) };
};
const companyTax = (t: { gewst: number; kst: number; soliKst: number }) => t.gewst + t.kst + t.soliKst;

/* Gesellschafterdarlehen vs. Eigenkapital (GmbH) */
export class ShareholderLoanMeasure implements Measure {
  readonly id = 'gesellschafterdarlehen';
  applies(i: Inputs) { const f = financingPlan(i); return i.profit > 0 && f.loan > 0 && f.loanInterest > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const f = financingPlan(i);
    const eq = { ...i, shareholderLoanInterest: 0 };
    const ln = { ...i, shareholderLoanInterest: f.loanInterest };
    const a = evalForm(eq, mc, 'GMBH'), b = evalForm(ln, mc, 'GMBH');
    const hz = mc.params.gewst.hinzurechnung;
    const hinz = hz.satz * Math.max(0, f.loanInterest + i.bankInterest - hz.freibetrag);
    const warnings = [tr('fin.der_zinssatz_muss_fremdueblich_sein')];
    if (hinz > 0) warnings.push(tr('fin.gewerbesteuerliche_hinzurechnung_8_nr_1', { hinz: e2(hinz) }));
    return {
      ...build({
        id: this.id, title: tr('fin.gesellschafterdarlehen_statt_eigenkapital'), type: 'dauerhaft', group: 'financing', informational: false,
        legalBasis: '§4 Abs. 4 EStG, §8 Nr. 1 GewStG, §32d Abs. 2 Nr. 1 Buchst. b EStG',
        conditions: [tr('fin.die_zinsen_mindern_den_gewinn'), tr('fin.beim_gesellschafter_beteiligung_ab_10'), tr('fin.der_zinssatz_muss_dem_fremdvergleich')],
        risk: 'mittel', warnings, changes: { shareholderLoanInterest: f.loanInterest },
        summary: tr('fin.zinsen_auf_die_gmbh_spart', { loanInterest: e2(f.loanInterest), loanInterestRate: pc(i.loanInterestRate), loan: e2(f.loan), taxes: e2(companyTax(a.taxes) - companyTax(b.taxes)), taxes2: e2(b.totalTax - companyTax(b.taxes) - (a.totalTax - companyTax(a.taxes))) }),
        facts: { interest: f.loanInterest, hinzurechnung: hinz, companyTaxEquity: companyTax(a.taxes), companyTaxLoan: companyTax(b.taxes), personalEquity: a.totalTax - companyTax(a.taxes), personalLoan: b.totalTax - companyTax(b.taxes), totalEquity: a.totalTax, totalLoan: b.totalTax, loan: f.loan },
      }, mc, { inputs: eq }, { inputs: ln }, 'GMBH'),
    };
  }
}

/* Bankdarlehen */
export class BankLoanMeasure implements Measure {
  readonly id = 'bankdarlehen';
  applies(i: Inputs) { const f = financingPlan(i); return i.profit > 0 && f.bank > 0 && f.bankInterest > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const f = financingPlan(i);
    const form = mc.focus;
    const base = { ...i, bankInterest: 0 }, mod = { ...i, bankInterest: f.bankInterest };
    const ra = evalForm(base, mc, form), rb = evalForm(mod, mc, form);
    // GmbH: the interest lowers company taxes only (the later dividend effect is not interest-related); other forms: whole income tax.
    const a = form === 'GMBH' ? companyTax(ra.taxes) : ra.totalTax, b = form === 'GMBH' ? companyTax(rb.taxes) : rb.totalTax;
    const saving = a - b, s = f.bankInterest > 0 ? saving / f.bankInterest : 0;
    const r = build({
      id: this.id, title: tr('fin.bankdarlehen_zinsen_mindern_die_steuer'), type: 'dauerhaft', group: 'financing', informational: true,
      legalBasis: '§4 Abs. 4 EStG, §8 Nr. 1 GewStG', risk: 'niedrig',
      conditions: [tr('fin.die_zinsen_sind_betriebsausgaben_wenn'), tr('fin.gewerbesteuer_25_der_zinsen_ueber')],
      summary: tr('fin.zinsen_kosten_nach_steuern_statt', { bankInterest: e2(f.bankInterest), saving: e2(f.bankInterest - saving), s: pc(i.bankInterestRate * (1 - s)), bankInterestRate: pc(i.bankInterestRate) }),
      warnings: [], facts: { interest: f.bankInterest, saving, marginalRate: s, afterTaxCostRate: i.bankInterestRate * (1 - s), afterTaxCost: f.bankInterest - saving, loan: f.bank },
    }, mc, { inputs: base }, { inputs: mod }, form);
    return r;
  }
}

/* Ausschüttung vs. Thesaurierung (GmbH), mit Rendite auf thesaurierte Gewinne */
export class GewinnverwendungMeasure implements Measure {
  readonly id = 'gewinnverwendung';
  applies(i: Inputs) { return i.profit > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const dist = { ...i, payoutRatio: 1 }, keep = { ...i, payoutRatio: 0 };
    const wealth = wealthOf(i, (h) => { const w = gmbhWealth(i, h, mc.provider, mc.ctx); return w.keep - w.distribute; });
    return { wealth, ...build({
      id: this.id, title: tr('fin.thesaurierung_statt_vollausschuettung'), type: 'Stundung', npvLabel: tr('ms.zinsvorteil'), group: 'financing', informational: true,
      legalBasis: '§20 Abs. 1 Nr. 1 EStG, §32d EStG', risk: 'niedrig',
      conditions: [tr('fin.thesaurierte_gewinne_werden_bei_der'), tr('fin.bei_der_schlussausschuettung_am_ende')],
      summary: tr('fin.vergleich_alles_ausschuetten_oder_alles', { retainedReturn: pc(i.retainedReturn), i: pc(privateReturnOf(i)) }),
      warnings: [],
    }, mc, { inputs: dist }, { inputs: keep }, 'GMBH') };
  }
}

/* Schütt-aus-Hol-zurück */
export class SchuettAusHolZurueckMeasure implements Measure {
  readonly id = 'schuett-aus-hol-zurueck';
  applies(i: Inputs) { return i.profit > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const keep = { ...i, payoutRatio: 0 }, round = { ...i, payoutRatio: 1 };
    const r = build({
      id: this.id, title: tr('fin.schuett_aus_hol_zurueck_statt'), type: 'dauerhaft', group: 'financing', informational: true,
      legalBasis: '§20 Abs. 1 Nr. 1 EStG, §32d EStG', risk: 'mittel',
      conditions: [tr('fin.der_gewinn_wird_ausgeschuettet_und'), tr('fin.die_gesellschafterebene_wird_besteuert_ohne')],
      summary: tr('fin.lehrbeispiel_gegenueber_dem_einfachen_einbehalten'),
      warnings: [tr('fin.missbrauchspruefung_42_ao_bei_kurzfristigem')],
    }, mc, { inputs: keep }, { inputs: round }, 'GMBH');
    const wealth = wealthOf(i, (h) => { const w = gmbhWealth(i, h, mc.provider, mc.ctx); return w.sahz - w.keep; });
    return { ...r, wealth, facts: { extraTax: -r.effect } };
  }
}

/* §34a Thesaurierungsbegünstigung (EU / PersG) */
export class Par34aMeasure implements Measure {
  readonly id = '34a';
  applies(i: Inputs) { return i.profit > 0 && i.retention34a > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const form: LegalForm = i.founders > 1 ? 'PERSG' : i.activity === 'freiberuflich' ? 'EU_FREIBERUF' : 'EU_GEWERBE';
    const ret = clamp01(i.retention34a);
    const g = Number.isFinite(i.profitGrowth) ? i.profitGrowth : 0, disc = Math.max(0, i.discountRate || 0);
    const est = (profit: number, y: number) => {
      const t = compareAllRaw({ ...i, profit }, mc.provider.forYear(y), { ...mc.ctx, lean: true }, only(form))[form].taxes;
      return t.est + t.soliEst;
    };
    const run = (h: number) => {
      let cum = 0, npv = 0, nachBase = 0, now0 = 0, diff0 = 0, T0 = 0;
      let p = mc.provider.forYear(BASE_YEAR);
      for (let k = 0; k < h; k++) {
        const y = BASE_YEAR + k; p = mc.provider.forYear(y);
        const profit = Math.max(0, i.profit * Math.pow(1 + g, k));
        const T = ret * profit;
        const diff = est(profit, y) - est(profit - T, y);
        const now = p.par34a.rate * (1 + p.soli.rate) * T;
        const saving = diff - now;
        cum += saving; npv += saving / Math.pow(1 + disc, k); nachBase += T - now;
        if (k === 0) { now0 = now; diff0 = diff; T0 = T; }
      }
      const nach = h > 1 && i.distributeAtEnd ? p.par34a.nachsteuer * (1 + p.soli.rate) * nachBase : 0;
      return { cumulative: cum - nach, npv: npv - nach / Math.pow(1 + disc, h - 1), saving0: diff0 - now0, now0, diff0, T0, nach };
    };
    const s = run(1), m = run(HORIZON_YEARS.medium), l = run(HORIZON_YEARS.long);
    const p0 = mc.params;
    const breakEven = p0.par34a.rate * (1 + p0.soli.rate);
    const mr = s.T0 > 0 ? s.diff0 / s.T0 : 0;
    const steps = new StepTrail()
      .add(tr('fin.im_betrieb_belassener_gewinn'), s.T0, '§34a Abs. 1 EStG', tr('fin.nicht_entnommener_teil_des_gewinns'), { expr: mul(num(ret, tr('eu.anteil'), 'user', { fmt: 'pct' }), num(i.profit, tr('eu.gewinn'), 'user')) })
      .add(tr('fin.einkommensteuer_darauf_nach_regeltarif'), s.diff0, '§32a EStG', tr('fin.mehr_einkommensteuer_inkl_soli_wenn'), {})
      .add(tr('fin.34a_steuer_soli', { rate: pc(p0.par34a.rate) }), s.now0, '§34a Abs. 1 S. 1 EStG', tr('fin.fester_satz_auf_den_nicht'),
        { expr: mul(num(p0.par34a.rate, tr('eu.satz'), 'law', { lawRef: '§34a Abs. 1 EStG', fmt: 'pct' }), num(1 + p0.soli.rate, tr('fin.soli_faktor'), 'law', { fmt: 'num' }), num(s.T0, tr('fin.betrag'), 'calculated')) })
      .add(tr('fin.ersparnis_dieses_jahr'), s.saving0, '', tr('fin.positiv_bedeutet_weniger_steuern_in'), { expr: sub(num(s.diff0, tr('fin.regeltarif'), 'calculated'), num(s.now0, '§34a-Steuer', 'calculated')) })
      .add(tr('fin.nachversteuerung_bei_spaeterer_entnahme'), p0.par34a.nachsteuer * (1 + p0.soli.rate) * (s.T0 - s.now0), '§34a Abs. 4 EStG', tr('fin.soli_auf_den_spaeter_entnommenen', { nachsteuer: pc(p0.par34a.nachsteuer) }), {})
      .build();
    return {
      id: this.id, title: '§34a statt Regeltarif', type: 'Stundung', npvLabel: tr('ms.zinsvorteil'), group: 'financing', informational: true,
      effect: s.saving0, effects: { short: s.saving0, medium: { cumulative: m.cumulative, npv: m.npv }, long: { cumulative: l.cumulative, npv: l.npv } },
      legalBasis: '§34a EStG', risk: 'mittel',
      conditions: [tr('fin.antrag_in_der_steuererklaerung_gilt'), tr('fin.nur_der_nicht_entnommene_gewinn'), tr('fin.sinnvoll_nur_wenn_der_persoenliche')],
      warnings: mr < breakEven ? [tr('fin.ihr_grenzsteuersatz_auf_diesen_teil', { mr: pc(mr), breakEven: pc(breakEven) })] : [],
      summary: tr('fin.jetzt_soli_statt_regeltarif_grenzsteuersatz', { rate: pc(p0.par34a.rate), mr: pc(mr), nachsteuer: pc(p0.par34a.nachsteuer), breakEven: pc(breakEven) }),
      wealth: wealthOf(i, (h) => { const w = par34aWealth(i, form, h, mc.provider, mc.ctx); return w.retain - w.withdraw; }),
      steps, form, facts: { retained: s.T0, nowTax: s.now0, normalTax: s.diff0, marginalRate: mr, breakEvenRate: breakEven, rate: p0.par34a.rate, nachversteuerung: p0.par34a.nachsteuer * (1 + p0.soli.rate) * (s.T0 - s.now0) },
    };
  }
}
export const FINANCING_IDS = ['gewinnverwendung', 'gesellschafterdarlehen', 'bankdarlehen', 'schuett-aus-hol-zurueck', '34a'] as const;
