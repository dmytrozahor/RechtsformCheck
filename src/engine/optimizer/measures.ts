import { StepTrail } from '../StepTrail';
import { sub, mul, min as emin, num } from '../expr';
import { compareAll as compareAllRaw } from '../rechtsform';
import { CalculatorRegistry, defaultRegistry } from '../calculators';
import { eligibleForms } from '../comparison';
import { project, HORIZON_YEARS } from '../projection';
import { HEBESATZ_PRESETS } from '../params/hebesatzPresets';
import { e2 } from '../text';
import { optimizeSalary } from './salary';
import type { Inputs, LegalForm, Step } from '../types';
import type { HorizonEffect, Measure, MeasureContext, MeasureResult, MeasureType, Risk } from './types';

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
    .add(labelBefore, before, 'Summe der Einzelsteuern', 'Steuern der betrachteten Rechtsform in diesem Jahr vor der Maßnahme.')
    .add(labelAfter, after, 'Summe der Einzelsteuern', 'Steuern nach der Maßnahme.')
    .add('Steuerersparnis dieses Jahr', before - after, '', 'Positiv bedeutet weniger Steuern.',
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
  return { ...m, warnings: m.warnings ?? [], effect: eff.short, effects: eff, steps: chain(before, after, 'Steuern ohne Maßnahme', 'Steuern mit Maßnahme'), form };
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
    if (vga) warnings.push('Angemessenheit und verdeckte Gewinnausschüttung prüfen (§8 Abs. 3 S. 2 KStG). Sozialversicherung bei nicht beherrschenden Geschäftsführer:innen ist nicht berücksichtigt.');
    let unboundedHint: string | undefined;
    if (limit === 'faustregel' && i.salaryCap <= 0) {
      const u = optimizeSalary(i, mc.params, mc.ctx, true, 'none');
      const tb = evalForm({ ...i, gfSalary: best }, mc, 'GMBH').totalTax;
      if (tb - u.total > 0.5) unboundedHint = `Ohne Begrenzung wäre das Gehalt ${e2(u.salary)} je Gründer:in und die Steuer ${e2(tb - u.total)} niedriger – das Risiko einer verdeckten Gewinnausschüttung wäre aber hoch.`;
    }
    const mod = { ...i, gfSalary: best };
    return build({
      id: this.id, title: 'Optimales Geschäftsführergehalt', type: 'dauerhaft', legalBasis: '§19 EStG, §4 Abs. 4 EStG, §8 Abs. 3 KStG',
      conditions: [limit === 'faustregel' ? `${share.label}. Annahme: Gehälter insgesamt höchstens ${Math.round(share.value * 100)} % des Gewinns vor Geschäftsführerbezügen und Steuern.` : 'Ohne Begrenzung: Das Gehalt darf bis zum vollen Gewinn steigen – das ist steuerlich meist nicht anerkannt.', 'Das Gehalt muss angemessen sein (Fremdvergleich).', 'Sozialversicherung bei nicht beherrschenden Gesellschafter-Geschäftsführer:innen ist nicht modelliert.', 'Schriftlicher Anstellungsvertrag.'],
      risk: over ? 'hoch' : vga ? 'mittel' : 'niedrig',
      summary: `Gehalt ${e2(best)} je Gründer:in statt ${e2(i.gfSalary)} senkt die Steuer der GmbH-Gruppe.${limit === 'faustregel' && i.salaryCap <= 0 ? ` ${share.label}.` : ''}`,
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
      id: this.id, title: 'Teileinkünfteverfahren statt Abgeltungsteuer', type: 'dauerhaft', legalBasis: '§32d Abs. 2 Nr. 3 EStG, §3 Nr. 40 EStG',
      conditions: ['Beteiligung von mindestens 25 % oder mindestens 1 % bei beruflicher Tätigkeit für die GmbH.', 'Antrag in der Steuererklärung.'],
      risk: 'niedrig',
      summary: already
        ? `Bei „Automatisch“ wird bereits die günstigere Methode genutzt${diff > 0.5 ? `; das Teileinkünfteverfahren spart ${e2(diff)} gegenüber der Abgeltungsteuer (Antrag nötig).` : '.'}`
        : better === 'teileinkuenfte' ? `Mit Antrag wird nur 60 % der Dividende besteuert (${e2(diff)} weniger als Abgeltungsteuer).` : 'Die Abgeltungsteuer ist bei Ihren Annahmen günstiger.',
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
      id: this.id, title: 'Gewinne in der GmbH belassen', type: 'Stundung', legalBasis: '§20 Abs. 1 Nr. 1 EStG (Besteuerung erst bei Ausschüttung)',
      conditions: ['Das Geld wird privat nicht gebraucht.', 'Die Steuer auf der Gesellschafterebene fällt erst bei einer späteren Ausschüttung an.'],
      risk: 'niedrig', npvLabel: 'Zinsvorteil', summary: 'Weniger Steuer in diesem Jahr; die Steuer auf der Gesellschafterebene wird nur aufgeschoben.',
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
    const warnings = ok ? [] : [`Die Gewinngrenze von ${e2(mc.params.iab.gewinngrenze)} (§7g Abs. 1 Nr. 1 EStG) ist überschritten – kein Investitionsabzugsbetrag.`];
    const r = build({
      id: this.id, title: 'Investitionsabzugsbetrag (§7g)', type: 'Stundung', legalBasis: '§7g EStG',
      conditions: ['Gewinn ohne IAB höchstens 200.000 €.', 'Investition in bewegliche, abnutzbare Wirtschaftsgüter innerhalb von 3 Jahren; überwiegend betrieblich genutzt.', 'Rückgängig machen, wenn nicht investiert wird (Zinsen).'],
      risk: 'niedrig', npvLabel: 'Zinsvorteil', warnings,
      summary: `${e2(x)} (50 % der geplanten Investition, max. 200.000 €) mindern den Gewinn 2026 und werden im Investitionsjahr zugerechnet.`,
      deltas: ok ? deltas : undefined,
    }, mc, { inputs: i }, { inputs: i, deltas }, mc.focus);
    r.steps = new StepTrail()
      .add('Geplante Investition', i.plannedInvestment, '§7g Abs. 1 EStG', 'Bewegliche Wirtschaftsgüter der nächsten drei Jahre.', { provenance: 'user' })
      .add('Investitionsabzugsbetrag', iab, '§7g Abs. 1 EStG', '50 % der Anschaffungskosten, höchstens 200.000 €.', { expr: emin(mul(num(mc.params.iab.rate, 'Satz', 'law', { lawRef: '§7g EStG', fmt: 'pct' }), num(i.plannedInvestment, 'Investition', 'user')), num(mc.params.iab.max, 'Höchstbetrag', 'law', { lawRef: '§7g EStG' })) })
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
      id: this.id, title: 'Degressive AfA (30 %)', type: 'Stundung', legalBasis: '§7 Abs. 2 EStG (Anschaffung 1.7.2025–31.12.2027)',
      conditions: ['Bewegliche Wirtschaftsgüter des Anlagevermögens, angeschafft zwischen 1.7.2025 und 31.12.2027.', 'Höchstens 30 % und höchstens das Dreifache der linearen AfA.', 'Spätere Wechsel zur linearen AfA möglich.'],
      risk: 'niedrig', npvLabel: 'Zinsvorteil', summary: `Im ersten Jahr ${e2(d)} mehr Abschreibung als linear; die Differenz kehrt sich über die Nutzungsdauer um.`,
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
    let best = { value: i.hebesatz, label: 'aktueller Standort' };
    let bestT = evalForm(i, mc, f).totalTax;
    for (const p of HEBESATZ_PRESETS) {
      const t = evalForm({ ...i, hebesatz: p.value }, mc, f).totalTax;
      if (t < bestT - 1e-9) { bestT = t; best = { value: p.value, label: p.label }; }
    }
    return build({
      id: this.id, title: `Standort: Hebesatz ${best.value} % (${best.label})`, type: 'dauerhaft', legalBasis: '§16 GewStG, §10 AO (Geschäftsleitung)',
      conditions: ['Tatsächliche Geschäftsleitung und Betriebsstätte am Standort nötig; keine Briefkastenfirma.', 'Mindesthebesatz 200 %.'],
      risk: 'hoch', summary: 'Nur zur Information: Der Hebesatz der Gemeinde bestimmt die Gewerbesteuer.',
      warnings: ['Ein Standortwechsel ist nur mit echter Verlagerung der Geschäftsleitung zulässig.'],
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
      id: this.id, title: best === cur ? 'Rechtsform bleibt günstigste' : `Wechsel zu ${best === 'GMBH' ? 'GmbH / UG' : best === 'PERSG' ? 'Personengesellschaft' : 'Einzelunternehmen'}`,
      type: 'dauerhaft', effect: eff.short, effects: eff, legalBasis: '§§ 1 KStG, 15 EStG; Umwandlung §§ 20, 24 UmwStG',
      conditions: ['Ein Wechsel verursacht Kosten (Gründung, Buchführung, Bilanzierung).', 'Steuerneutrale Umwandlung nur unter den Voraussetzungen des UmwStG.', 'Haftung und Nachfolge mitbedenken.'],
      risk: 'mittel', warnings: [], summary: `Unterschied der Jahressteuer zwischen ${cur} und ${best}.`,
      steps: chain(res[cur].totalTax, res[best].totalTax, 'Steuern aktuelle Form', 'Steuern günstigste Form'),
      changes: best !== cur ? { currentForm: best } : undefined, form: best,
    };
  }
}
