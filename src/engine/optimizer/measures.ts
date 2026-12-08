import { StepTrail } from '../StepTrail';
import { sub, mul, min as emin, num } from '../expr';
import { compareAll as compareAllRaw } from '../rechtsform';
import { CalculatorRegistry, defaultRegistry } from '../calculators';
import { eligibleForms } from '../comparison';
import { project, HORIZON_YEARS } from '../projection';
import { hebesatzPresetsFor } from '../params/hebesatzPresets';
import { e2 } from '../text';
import { optimizeSalary } from './salary';
import type { Inputs, LegalForm, Step } from '../types';
import type { HorizonEffect, Measure, MeasureContext, MeasureResult, MeasureType, Risk } from './types';
import { tr, msgFor, getLang } from '../../i18n';

const BASE_YEAR = 2026;
const singles = new Map<LegalForm, CalculatorRegistry>();
export const only = (f: LegalForm): CalculatorRegistry => {
  let r = singles.get(f);
  if (!r) { r = new CalculatorRegistry().register(defaultRegistry.get(f)!); singles.set(f, r); }
  return r;
};
/** Fast single-form evaluation without explanation steps. */
export const evalForm = (i: Inputs, mc: MeasureContext, f: LegalForm) =>
  compareAllRaw(i, mc.params, { ...mc.ctx, lean: true }, only(f))[f];

export interface Scenario { inputs: Inputs; deltas?: Record<number, number> }

/** Tax of one form in the current year (single-year view). */
export function totalNow(mc: MeasureContext, s: Scenario, form: LegalForm): number {
  const profit = Math.max(0, s.inputs.profit + (s.deltas?.[BASE_YEAR] ?? 0));
  return evalForm({ ...s.inputs, profit }, mc, form).totalTax;
}

export function effects(mc: MeasureContext, base: Scenario, mod: Scenario, form: LegalForm): MeasureResult['effects'] {
  const over = (h: number): HorizonEffect => {
    const b = project(base.inputs, h, mc.provider, { ...mc.ctx, lean: true }, base.deltas, only(form)).byForm[form];
    const m = project(mod.inputs, h, mc.provider, { ...mc.ctx, lean: true }, mod.deltas, only(form)).byForm[form];
    return { cumulative: b.total - m.total, npv: b.npv - m.npv };
  };
  return { short: totalNow(mc, base, form) - totalNow(mc, mod, form), medium: over(HORIZON_YEARS.medium), long: over(HORIZON_YEARS.long) };
}

function chain(before: number, after: number, labelBefore: string, labelAfter: string): Step[] {
  return new StepTrail()
    .add(labelBefore, before, tr('eu.summe_der_einzelsteuern'), tr('ms.steuern_der_betrachteten_rechtsform_in'))
    .add(labelAfter, after, tr('eu.summe_der_einzelsteuern'), tr('ms.steuern_nach_der_massnahme'))
    .add(tr('ms.steuerersparnis_dieses_jahr'), before - after, '', tr('ms.positiv_bedeutet_weniger_steuern'),
      { expr: sub(num(before, labelBefore, 'calculated'), num(after, labelAfter, 'calculated')) })
    .build();
}

export function build(
  m: { id: string; title: string; type: MeasureType; legalBasis: string; conditions: string[]; risk: Risk; summary: string; warnings?: string[]; changes?: Partial<Inputs>; deltas?: Record<number, number>; npvLabel?: string; unboundedHint?: string; informational?: boolean; group?: 'financing'; facts?: Record<string, number> },
  mc: MeasureContext, base: Scenario, mod: Scenario, form: LegalForm,
): MeasureResult {
  const eff = effects(mc, base, mod, form);
  const before = totalNow(mc, base, form);
  const after = totalNow(mc, mod, form);
  return { ...m, warnings: m.warnings ?? [], effect: eff.short, effects: eff, steps: chain(before, after, tr('ms.steuern_ohne_massnahme'), tr('ms.steuern_mit_massnahme')), form };
}

/* 1. GF-Gehalt vs. Ausschüttung */
export class SalarySplitMeasure implements Measure {
  readonly id = 'gmbh-salary-split';
  applies(i: Inputs) { return i.profit > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const N = Math.max(1, i.founders);
    const limit = i.salaryLimit ?? 'faustregel';
    const share = mc.params.heuristics.gfSalaryShare;
    const opt = optimizeSalary(i, mc.params, mc.ctx, true, limit);
    // Never recommend something worse than the current setting (e.g. a current salary above the Faustregel).
    const keep = evalForm(i, mc, 'GMBH').totalTax <= opt.total + 1e-9;
    const best = keep ? i.gfSalary : opt.salary;
    const over = best * N > share.value * i.profit + 1e-9;
    const vga = best > 150000 || over;
    const warnings: string[] = [];
    if (vga) warnings.push(tr('ms.angemessenheit_und_verdeckte_gewinnausschuettung_pruefen'));
    let unboundedHint: string | undefined;
    if (limit === 'faustregel' && i.salaryCap <= 0) {
      const u = optimizeSalary(i, mc.params, mc.ctx, true, 'none');
      const tb = evalForm({ ...i, gfSalary: best }, mc, 'GMBH').totalTax;
      if (tb - u.total > 0.5) unboundedHint = tr('ms.ohne_begrenzung_waere_das_gehalt', { salary: e2(u.salary), total: e2(tb - u.total) });
    }
    const mod = { ...i, gfSalary: best };
    return build({
      id: this.id, title: tr('ms.optimales_geschaeftsfuehrergehalt'), type: 'dauerhaft', legalBasis: '§19 EStG, §4 Abs. 4 EStG, §8 Abs. 3 KStG',
      conditions: [limit === 'faustregel' ? tr('ms.annahme_gehaelter_insgesamt_hoechstens_des', { label: tr('par.faustregel_keine_feste_grenze_einzelfall'), value: Math.round(share.value * 100) }) : tr('ms.ohne_begrenzung_das_gehalt_darf'), tr('ms.das_gehalt_muss_angemessen_sein'), tr('ms.sozialversicherung_bei_nicht_beherrschenden_gesellschafter'), tr('ms.schriftlicher_anstellungsvertrag')],
      risk: over ? 'hoch' : vga ? 'mittel' : 'niedrig',
      summary: tr('ms.gehalt_je_gruender_in_statt', { best: e2(best), gfSalary: e2(i.gfSalary), label: limit === 'faustregel' && i.salaryCap <= 0 ? ` ${tr('par.faustregel_keine_feste_grenze_einzelfall')}.` : '' }),
      warnings, changes: { gfSalary: best }, unboundedHint,
    }, mc, { inputs: i }, { inputs: mod }, 'GMBH');
  }
}

/* 2. Teileinkünfteverfahren */
export class DividendMethodMeasure implements Measure {
  readonly id = 'dividend-method';
  applies(i: Inputs) { return i.profit > 0 && i.payoutRatio > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const a = evalForm({ ...i, dividendMethod: 'abgeltung' }, mc, 'GMBH').totalTax;
    const t = evalForm({ ...i, dividendMethod: 'teileinkuenfte' }, mc, 'GMBH').totalTax;
    const better: 'abgeltung' | 'teileinkuenfte' = t < a - 1e-9 ? 'teileinkuenfte' : 'abgeltung';
    const diff = Math.max(0, a - t);
    // The effect is measured against the user's CURRENT setting: with "auto" the cheaper method is already used.
    const mod = { ...i, dividendMethod: i.dividendMethod === 'auto' ? 'auto' as const : better };
    const already = i.dividendMethod === 'auto';
    return build({
      id: this.id, title: tr('ms.teileinkuenfteverfahren_statt_abgeltungsteuer'), type: 'dauerhaft', legalBasis: '§32d Abs. 2 Nr. 3 EStG, §3 Nr. 40 EStG',
      conditions: [tr('ms.beteiligung_von_mindestens_25_oder'), tr('ms.antrag_in_der_steuererklaerung')],
      risk: 'niedrig',
      summary: already
        ? tr('ms.bei_automatisch_wird_bereits_die', { diff: diff > 0.5 ? tr('ms.das_teileinkuenfteverfahren_spart_gegenueber_der', { diff: e2(diff) }) : '.' })
        : better === 'teileinkuenfte' ? tr('ms.mit_antrag_wird_nur_60', { diff: e2(diff) }) : tr('ms.die_abgeltungsteuer_ist_bei_ihren'),
      changes: !already && better !== i.dividendMethod ? { dividendMethod: better } : undefined,
    }, mc, { inputs: i }, { inputs: mod }, 'GMBH');
  }
}

/* 3. Thesaurierung */
export class ThesaurierungMeasure implements Measure {
  readonly id = 'thesaurierung';
  applies(i: Inputs) { return i.profit > 0 && i.payoutRatio > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const mod = { ...i, payoutRatio: 0 };
    return build({
      id: this.id, title: tr('ms.gewinne_in_der_gmbh_belassen'), type: 'Stundung', legalBasis: tr('ms.lb_thesaurierung'),
      conditions: [tr('ms.das_geld_wird_privat_nicht'), tr('ms.die_steuer_auf_der_gesellschafterebene')],
      risk: 'niedrig', npvLabel: tr('ms.zinsvorteil'), summary: tr('ms.weniger_steuer_in_diesem_jahr'),
      changes: { payoutRatio: 0 },
    }, mc, { inputs: i }, { inputs: mod }, 'GMBH');
  }
}

/* 4. IAB §7g */
export function iabAmount(i: Inputs, mc: Pick<MeasureContext, 'params'>): number {
  return Math.min(mc.params.iab.rate * i.plannedInvestment, mc.params.iab.max);
}
export class IabMeasure implements Measure {
  readonly id = 'iab-7g';
  applies(i: Inputs) { return i.plannedInvestment > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const iab = iabAmount(i, mc);
    const ok = i.profit <= mc.params.iab.gewinngrenze;
    const x = ok ? iab : 0;
    const inv = Math.max(BASE_YEAR + 1, Math.floor(i.investmentYear));
    const deltas = { [BASE_YEAR]: -x, [inv]: x };
    const warnings = ok ? [] : [tr('ms.die_gewinngrenze_von_7g_abs', { gewinngrenze: e2(mc.params.iab.gewinngrenze) })];
    const r = build({
      id: this.id, title: tr('ms.investitionsabzugsbetrag_7g'), type: 'Stundung', legalBasis: '§7g EStG',
      conditions: [tr('ms.gewinn_ohne_iab_hoechstens_200'), tr('ms.investition_in_bewegliche_abnutzbare_wirtschaftsgueter'), tr('ms.rueckgaengig_machen_wenn_nicht_investiert')],
      risk: 'niedrig', npvLabel: tr('ms.zinsvorteil'), warnings,
      summary: tr('ms.50_der_geplanten_investition_max', { x: e2(x) }),
      deltas: ok ? deltas : undefined,
    }, mc, { inputs: i }, { inputs: i, deltas }, mc.focus);
    r.steps = new StepTrail()
      .add(tr('ms.geplante_investition'), i.plannedInvestment, '§7g Abs. 1 EStG', tr('ms.bewegliche_wirtschaftsgueter_der_naechsten_drei'), { provenance: 'user' })
      .add(tr('ms.investitionsabzugsbetrag'), iab, '§7g Abs. 1 EStG', tr('ms.50_der_anschaffungskosten_hoechstens_200'), { expr: emin(mul(num(mc.params.iab.rate, tr('eu.satz'), 'law', { lawRef: '§7g EStG', fmt: 'pct' }), num(i.plannedInvestment, tr('ms.investition'), 'user')), num(mc.params.iab.max, tr('ms.hoechstbetrag'), 'law', { lawRef: '§7g EStG' })) })
      .build().concat(r.steps);
    return r;
  }
}

/* 5. Degressive AfA */
export function degressiveAfaDiff(i: Inputs, mc: Pick<MeasureContext, 'params'>): number {
  const A = i.investmentAmount, nd = Math.max(1, Math.floor(i.usefulLife));
  const rate = Math.min(mc.params.afaDegressiv.rate, mc.params.afaDegressiv.faktor / nd);
  return Math.max(0, rate * A - A / nd);
}
export class DegressiveAfaMeasure implements Measure {
  readonly id = 'degressive-afa';
  applies(i: Inputs) { return i.investmentAmount > 0 && i.usefulLife >= 1; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const d = degressiveAfaDiff(i, mc);
    const nd = Math.max(1, Math.floor(i.usefulLife));
    const deltas: Record<number, number> = { [BASE_YEAR]: -d };
    for (let k = 1; k < nd; k++) deltas[BASE_YEAR + k] = d / (nd - 1);
    return build({
      id: this.id, title: tr('ms.degressive_afa_30'), type: 'Stundung', legalBasis: tr('ms.lb_afa'),
      conditions: [tr('ms.bewegliche_wirtschaftsgueter_des_anlagevermoegens_angeschafft'), tr('ms.hoechstens_30_und_hoechstens_das'), tr('ms.spaetere_wechsel_zur_linearen_afa')],
      risk: 'niedrig', npvLabel: tr('ms.zinsvorteil'), summary: tr('ms.im_ersten_jahr_mehr_abschreibung', { d: e2(d) }),
      deltas,
    }, mc, { inputs: i }, { inputs: i, deltas }, mc.focus);
  }
}

/* 6. Standort */
export class StandortMeasure implements Measure {
  readonly id = 'standort';
  applies(i: Inputs) { return i.profit > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const f = mc.focus;
    let best = { value: i.hebesatz, label: tr('ms.aktueller_standort') };
    let bestT = evalForm(i, mc, f).totalTax;
    for (const p of hebesatzPresetsFor(msgFor(getLang()))) {
      const t = evalForm({ ...i, hebesatz: p.value }, mc, f).totalTax;
      if (t < bestT - 1e-9) { bestT = t; best = { value: p.value, label: p.label }; }
    }
    return build({
      id: this.id, title: tr('ms.standort_hebesatz', { value: best.value, label: best.label }), type: 'dauerhaft', legalBasis: tr('ms.lb_standort'),
      conditions: [tr('ms.tatsaechliche_geschaeftsleitung_und_betriebsstaette_am'), tr('ms.mindesthebesatz_200')],
      risk: 'hoch', summary: tr('ms.nur_zur_information_der_hebesatz'),
      warnings: [tr('ms.ein_standortwechsel_ist_nur_mit')],
      changes: best.value !== i.hebesatz ? { hebesatz: best.value } : undefined,
    }, mc, { inputs: i }, { inputs: { ...i, hebesatz: best.value } }, f);
  }
}

/* 7. Rechtsformwechsel */
export function defaultCurrentForm(i: Pick<Inputs, 'founders' | 'activity'>): LegalForm {
  return i.founders >= 2 ? 'PERSG' : i.activity === 'freiberuflich' ? 'EU_FREIBERUF' : 'EU_GEWERBE';
}
export class RechtsformMeasure implements Measure {
  readonly id = 'rechtsform';
  applies(i: Inputs) { return i.profit > 0; }
  evaluate(i: Inputs, mc: MeasureContext): MeasureResult {
    const el = eligibleForms(i).forms;
    const cur: LegalForm = i.currentForm !== 'auto' && el.includes(i.currentForm) ? i.currentForm : defaultCurrentForm(i);
    const res = compareAllRaw(i, mc.params, { ...mc.ctx, lean: true });
    const best = el.reduce((a, b) => (res[b].totalTax < res[a].totalTax - 1e-9 ? b : a), cur);
    const eff = {
      short: res[cur].totalTax - res[best].totalTax,
      ...(() => {
        const over = (h: number): HorizonEffect => {
          const p = project(i, h, mc.provider, { ...mc.ctx, lean: true });
          return { cumulative: p.byForm[cur].total - p.byForm[best].total, npv: p.byForm[cur].npv - p.byForm[best].npv };
        };
        return { medium: over(HORIZON_YEARS.medium), long: over(HORIZON_YEARS.long) };
      })(),
    };
    return {
      id: this.id, title: best === cur ? tr('ms.rechtsform_bleibt_guenstigste') : tr('ms.wechsel_zu', { PERSG: best === 'GMBH' ? tr('gm.gmbh_ug') : best === 'PERSG' ? tr('pg.personengesellschaft') : tr('ms.einzelunternehmen') }),
      type: 'dauerhaft', effect: eff.short, effects: eff, legalBasis: tr('ms.lb_wechsel'),
      conditions: [tr('ms.ein_wechsel_verursacht_kosten_gruendung'), tr('ms.steuerneutrale_umwandlung_nur_unter_den'), tr('ms.haftung_und_nachfolge_mitbedenken')],
      risk: 'mittel', warnings: [], summary: tr('ms.unterschied_der_jahressteuer_zwischen_und', { cur: cur, best: best }),
      steps: chain(res[cur].totalTax, res[best].totalTax, tr('ms.steuern_aktuelle_form'), tr('ms.steuern_guenstigste_form')),
      changes: best !== cur ? { currentForm: best } : undefined, form: best,
    };
  }
}
