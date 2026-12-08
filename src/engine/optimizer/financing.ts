import { StepTrail } from '../StepTrail';
import { sub, mul, num } from '../expr';
import { compareAll as compareAllRaw } from '../rechtsform';
import { e2, pc } from '../text';
import { evalForm, build, only } from './measures';
import { HORIZON_YEARS, BASE_YEAR } from '../projection';
import { gmbhWealth, par34aWealth, discountAt, privateReturnOf } from '../wealth';
import type { Inputs, LegalForm } from '../types';
import type { Measure, MeasureContext, MeasureResult } from './types';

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
    const warnings = ['Der Zinssatz muss fremdüblich sein, sonst droht eine verdeckte Gewinnausschüttung (§8 Abs. 3 S. 2 KStG). Schriftlicher Darlehensvertrag nötig.'];
    if (hinz > 0) warnings.push(`Gewerbesteuerliche Hinzurechnung: ${e2(hinz)} (§8 Nr. 1 GewStG, 25 % der Zinsen über 200.000 €).`);
    return {
      ...build({
        id: this.id, title: 'Gesellschafterdarlehen statt Eigenkapital', type: 'dauerhaft', group: 'financing', informational: false,
        legalBasis: '§4 Abs. 4 EStG, §8 Nr. 1 GewStG, §32d Abs. 2 Nr. 1 Buchst. b EStG',
        conditions: ['Die Zinsen mindern den Gewinn der GmbH (Betriebsausgabe).', 'Beim Gesellschafter (Beteiligung ab 10 %) werden die Zinsen mit dem persönlichen Steuersatz besteuert, nicht mit der Abgeltungsteuer.', 'Der Zinssatz muss dem Fremdvergleich standhalten.'],
        risk: 'mittel', warnings, changes: { shareholderLoanInterest: f.loanInterest },
        summary: `Zinsen ${e2(f.loanInterest)} (${pc(i.loanInterestRate)} auf ${e2(f.loan)}): Die GmbH spart ${e2(companyTax(a.taxes) - companyTax(b.taxes))} Steuern, beim Gesellschafter steigt die Steuer um ${e2(b.totalTax - companyTax(b.taxes) - (a.totalTax - companyTax(a.taxes)))}.`,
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
      id: this.id, title: 'Bankdarlehen: Zinsen mindern die Steuer', type: 'dauerhaft', group: 'financing', informational: true,
      legalBasis: '§4 Abs. 4 EStG, §8 Nr. 1 GewStG', risk: 'niedrig',
      conditions: ['Die Zinsen sind Betriebsausgaben, wenn das Darlehen betrieblich genutzt wird.', 'Gewerbesteuer: 25 % der Zinsen über 200.000 € werden hinzugerechnet (bei der GmbH berücksichtigt).'],
      summary: `Zinsen ${e2(f.bankInterest)} kosten nach Steuern ${e2(f.bankInterest - saving)} (${pc(i.bankInterestRate * (1 - s))} statt ${pc(i.bankInterestRate)}).`,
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
      id: this.id, title: 'Thesaurierung statt Vollausschüttung', type: 'Stundung', npvLabel: 'Zinsvorteil', group: 'financing', informational: true,
      legalBasis: '§20 Abs. 1 Nr. 1 EStG, §32d EStG', risk: 'niedrig',
      conditions: ['Thesaurierte Gewinne werden bei der GmbH weiter mit der Rendite angelegt (Eingabe „Rendite thesaurierter Gewinne“).', 'Bei der Schlussausschüttung am Ende des Zeitraums fällt die Steuer auf Gesellschafterebene an.'],
      summary: `Vergleich: alles ausschütten oder alles einbehalten. Unterschied in diesem Jahr; über mehrere Jahre zählt das Vermögen am Ende: Einbehalten (Rendite ${pc(i.retainedReturn)} p. a. in der GmbH, Schlussausschüttung) gegen Ausschütten und privat anlegen (Rendite ${pc(privateReturnOf(i))} p. a., Abgeltungsteuer).`,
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
      id: this.id, title: 'Schütt-aus-Hol-zurück statt Einbehalten', type: 'dauerhaft', group: 'financing', informational: true,
      legalBasis: '§20 Abs. 1 Nr. 1 EStG, §32d EStG', risk: 'mittel',
      conditions: ['Der Gewinn wird ausgeschüttet und anschließend als Eigenkapital oder Darlehen wieder eingelegt.', 'Die Gesellschafterebene wird besteuert, ohne dass Geld das Unternehmen verlässt.'],
      summary: 'Lehrbeispiel: Gegenüber dem einfachen Einbehalten entsteht Steuer auf Gesellschafterebene, ohne dass sich beim Kapital etwas ändert. Meist nachteilig.',
      warnings: ['Missbrauchsprüfung (§42 AO) bei kurzfristigem Hin und Her.'],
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
      .add('Im Betrieb belassener Gewinn', s.T0, '§34a Abs. 1 EStG', 'Nicht entnommener Teil des Gewinns, auf Antrag begünstigt.', { expr: mul(num(ret, 'Anteil', 'user', { fmt: 'pct' }), num(i.profit, 'Gewinn', 'user')) })
      .add('Einkommensteuer darauf nach Regeltarif', s.diff0, '§32a EStG', 'Mehr-Einkommensteuer (inkl. Soli), wenn dieser Teil normal besteuert wird.', {})
      .add(`§34a-Steuer (${pc(p0.par34a.rate)} + Soli)`, s.now0, '§34a Abs. 1 S. 1 EStG', 'Fester Satz auf den nicht entnommenen Gewinn (Satz je Veranlagungszeitraum, Gesetz).',
        { expr: mul(num(p0.par34a.rate, 'Satz', 'law', { lawRef: '§34a Abs. 1 EStG', fmt: 'pct' }), num(1 + p0.soli.rate, 'Soli-Faktor', 'law', { fmt: 'num' }), num(s.T0, 'Betrag', 'calculated')) })
      .add('Ersparnis dieses Jahr', s.saving0, '', 'Positiv bedeutet weniger Steuern in diesem Jahr; später folgt die Nachversteuerung.', { expr: sub(num(s.diff0, 'Regeltarif', 'calculated'), num(s.now0, '§34a-Steuer', 'calculated')) })
      .add('Nachversteuerung bei späterer Entnahme', p0.par34a.nachsteuer * (1 + p0.soli.rate) * (s.T0 - s.now0), '§34a Abs. 4 EStG', `${pc(p0.par34a.nachsteuer)} + Soli auf den später entnommenen, zuvor begünstigten Betrag.`, {})
      .build();
    return {
      id: this.id, title: '§34a statt Regeltarif', type: 'Stundung', npvLabel: 'Zinsvorteil', group: 'financing', informational: true,
      effect: s.saving0, effects: { short: s.saving0, medium: { cumulative: m.cumulative, npv: m.npv }, long: { cumulative: l.cumulative, npv: l.npv } },
      legalBasis: '§34a EStG', risk: 'mittel',
      conditions: ['Antrag in der Steuererklärung; gilt für Einzelunternehmen und Personengesellschaften mit Gewinn aus Gewerbebetrieb, Land- und Forstwirtschaft oder selbständiger Arbeit.', 'Nur der nicht entnommene Gewinn wird begünstigt; Überentnahmen lösen Nachversteuerung aus.', 'Sinnvoll nur, wenn der persönliche Grenzsteuersatz deutlich über dem §34a-Satz liegt.'],
      warnings: mr < breakEven ? [`Ihr Grenzsteuersatz auf diesen Teil (${pc(mr)}) liegt unter dem §34a-Satz inkl. Soli (${pc(breakEven)}): Die Begünstigung lohnt sich jetzt nicht.`] : [],
      summary: `Jetzt ${pc(p0.par34a.rate)} + Soli statt Regeltarif (${pc(mr)} Grenzsteuersatz); später ${pc(p0.par34a.nachsteuer)} + Soli Nachversteuerung. Break-even: Grenzsteuersatz ${pc(breakEven)}.`,
      wealth: wealthOf(i, (h) => { const w = par34aWealth(i, form, h, mc.provider, mc.ctx); return w.retain - w.withdraw; }),
      steps, form, facts: { retained: s.T0, nowTax: s.now0, normalTax: s.diff0, marginalRate: mr, breakEvenRate: breakEven, rate: p0.par34a.rate, nachversteuerung: p0.par34a.nachsteuer * (1 + p0.soli.rate) * (s.T0 - s.now0) },
    };
  }
}
export const FINANCING_IDS = ['gewinnverwendung', 'gesellschafterdarlehen', 'bankdarlehen', 'schuett-aus-hol-zurueck', '34a'] as const;
