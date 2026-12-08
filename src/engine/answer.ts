import { breakEven } from './breakEven';
import { TaxParamsProvider } from './params';
import { formatEur } from './format';
import { pc } from './text';
import { optimizeSalary } from './optimizer/salary';
import { rankMeasures } from './optimizer/rank';
import type { Comparison } from './comparison';
import type { Inputs, LegalForm, TaxParams } from './types';
import type { MeasureResult } from './optimizer/types';
import { deMsg, getLang, withLang } from '../i18n';
import type { Msg } from '../i18n';

const names = (tr: Msg): Record<LegalForm, string> => ({
  EU_GEWERBE: tr('ans.das_einzelunternehmen'), EU_FREIBERUF: tr('ans.die_freiberufliche_einzelpraxis'), PERSG: tr('ans.die_personengesellschaft'), GMBH: tr('ans.die_gmbh_ug'),
});
const namesAcc = (tr: Msg): Record<LegalForm, string> => ({
  EU_GEWERBE: tr('ans.ein_einzelunternehmen'), EU_FREIBERUF: tr('ans.eine_freiberufliche_einzelpraxis'), PERSG: tr('ans.eine_personengesellschaft'), GMBH: tr('ans.eine_gmbh'),
});
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Answer-first sentence (SPEC §9.7.2). Accounts for the salary-optimized GmbH. */
export function answerSentence(inputs: Inputs, c: Comparison, params: TaxParams = TaxParamsProvider.default(), tr: Msg = deMsg): string {
  if (tr.lang !== getLang()) return withLang(tr.lang, () => answerSentence(inputs, c, params, tr));
  const NAME = names(tr), NAME_ACC = namesAcc(tr);
  const other = c.eligible.find((f) => f !== 'GMBH') ?? c.cheapest;
  const otherT = c.results[other].totalTax;
  const curG = c.results.GMBH.totalTax;
  const opt = optimizeSalary(inputs, params);
  const optG = Math.min(curG, opt.total);
  const who = inputs.founders > 1 ? ' ' + tr('ans.gruender_innen_gesamt', { founders: inputs.founders }) : '';
  const profit = formatEur(inputs.profit);
  const perF = inputs.founders > 1 ? ' ' + tr('ans.je_gruender_in') : '';
  const salaryDiffers = opt.total < curG - 0.5;
  let s: string;
  let best: LegalForm;
  if (optG < otherT - 0.5) {
    best = 'GMBH';
    if (curG < otherT - 0.5) {
      s = tr('ans.bei_gewinn_ist_guenstiger_steuern', { profit: profit, who: who, GMBH: NAME.GMBH, curG: formatEur(curG), curG2: formatEur(otherT - curG), other: NAME_ACC[other] });
      if (salaryDiffers) s += ' ' + tr('ans.mit_optimiertem_gf_gehalt_sind', { salary: formatEur(opt.salary), perF: perF, optG: formatEur(optG) });
    } else {
      s = tr('ans.bei_gewinn_waere_mit_optimiertem', { profit: profit, who: who, GMBH: NAME.GMBH, salary: formatEur(opt.salary), perF: perF, optG: formatEur(optG), optG2: formatEur(otherT - optG), other: NAME_ACC[other], otherT: formatEur(otherT), other2: NAME[other], curG: formatEur(curG) });
    }
  } else if (Math.abs(optG - otherT) <= 0.5) {
    best = other;
    s = tr('ans.bei_gewinn_sind_und_gleich', { profit: profit, who: who, other: NAME[other], GMBH: NAME.GMBH, otherT: formatEur(otherT) });
  } else {
    best = other;
    s = tr('ans.bei_gewinn_ist_guenstiger_steuern_2', { profit: profit, who: who, other: NAME[other], otherT: formatEur(otherT), otherT2: formatEur(optG - otherT), GMBH: NAME_ACC.GMBH, salaryDiffers: salaryDiffers ? ' ' + tr('ans.auch_mit_optimiertem_gf_gehalt') : '' });
  }
  const be = breakEven(inputs, [20000, 500000], 10000, params, other, true);
  const pay = tr('ans.bei_ausschuettung', { payoutRatio: Math.round(inputs.payoutRatio * 100) });
  const say = (r: { profit: number | null; status: string } | undefined, what: string) =>
    !r ? '' : r.status === 'found' ? tr('ans.ab_ca', { what: what, profit: formatEur(Math.round(r.profit! / 1000) * 1000) })
      : r.status === 'alreadyCheaper' ? tr('ans.bereits_ab_20_000', { what: what }) : tr('ans.bis_500_000_nicht', { what: what });
  const lead = best === 'GMBH' ? tr('ans.die_gmbh_lohnt_sich') : tr('ans.eine_gmbh_lohnt_sich');
  const leadNone = best === 'GMBH' ? tr('ans.die_gmbh_lohnt_nicht') : tr('ans.eine_gmbh_lohnt_nicht');
  if (be.status === 'none' && be.optimized?.status === 'none') s += ' ' + tr('ans.im_bereich_bis_500_000', { lead: leadNone, pay: pay });
  else s += ` ${lead} ${say(be, tr('ans.bei_aktuellen_einstellungen'))}, ${say(be.optimized, tr('ans.mit_optimiertem_gehalt'))} (${pay}).`;
  return cap(s);
}

/** Questions for the tax adviser, generated from active measures and inputs (SPEC §9.7.6). */
export function adviserQuestions(inputs: Inputs, measures: MeasureResult[], params: TaxParams = TaxParamsProvider.default(), tr: Msg = deMsg): string[] {
  if (tr.lang !== getLang()) return withLang(tr.lang, () => adviserQuestions(inputs, measures, params, tr));
  const q: string[] = [];
  const ids = new Set(measures.filter((m) => m.effect > 0.5).map((m) => m.id));
  const m = (id: string) => measures.find((x) => x.id === id);
  if (ids.has('gmbh-salary-split')) q.push(tr('ans.ist_ein_geschaeftsfuehrergehalt_von_je', { gfSalary: formatEur(m('gmbh-salary-split')!.changes?.gfSalary ?? inputs.gfSalary) }));
  if (inputs.plannedInvestment > 0) q.push(tr('ans.liegt_der_gewinn_ohne_investitionsabzugsbetrag', { gewinngrenze: formatEur(params.iab.gewinngrenze) }));
  if (inputs.investmentAmount > 0) q.push(tr('ans.kommt_fuer_die_geplante_anschaffung'));
  if (ids.has('dividend-method') || inputs.payoutRatio > 0) q.push(tr('ans.erfuellen_wir_die_voraussetzungen_fuer'));
  if (inputs.payoutRatio < 1) q.push(tr('ans.wann_und_in_welcher_hoehe'));
  if (inputs.founders > 1 && inputs.activity === 'freiberuflich') q.push(tr('ans.besteht_bei_unserer_freiberuflichen_gesellschaft'));
  q.push(tr('ans.welche_einmaligen_und_laufenden_kosten'));
  if (inputs.hebesatz !== 200 && ids.has('standort')) q.push(tr('ans.ist_ein_anderer_standort_mit'));
  q.push(tr('ans.welche_annahmen_dieser_simulation_keine'));
  return q;
}

/** Plain-text summary for the clipboard (SPEC §9.7.6). */
export function buildSummary(inputs: Inputs, c: Comparison, measures: MeasureResult[], disclaimer: string, params: TaxParams = TaxParamsProvider.default(), tr: Msg = deMsg): string {
  if (tr.lang !== getLang()) return withLang(tr.lang, () => buildSummary(inputs, c, measures, disclaimer, params, tr));
  const NAME = names(tr);
  const L: string[] = [];
  L.push(tr('ans.rechtsformcheck_zusammenfassung_steuerrecht_2026'));
  L.push('');
  L.push(answerSentence(inputs, c, params, tr));
  L.push('');
  L.push(tr('ans.angaben'));
  L.push(tr('ans.gewinn_vor_steuern_taetigkeit_gruender', { profit: formatEur(inputs.profit), freiberuflich: inputs.activity === 'gewerblich' ? 'gewerblich' : 'freiberuflich', founders: inputs.founders }));
  L.push(tr('ans.hebesatz_veranlagung', { hebesatz: inputs.hebesatz, joint: inputs.assessment === 'joint' ? tr('ans.zusammen_splitting') : tr('ans.einzeln') }));
  L.push(tr('ans.gmbh_gehalt_je_gruender_in', { gfSalary: formatEur(inputs.gfSalary), payoutRatio: Math.round(inputs.payoutRatio * 100) }));
  L.push('');
  L.push(tr('ans.steuern_gesamt_je_rechtsform'));
  for (const f of c.eligible) L.push(tr('ans.vom_gewinn', { f: cap(NAME[f]), totalTax: formatEur(c.results[f].totalTax), effectiveRate: pc(c.results[f].effectiveRate) }));
  const top = rankMeasures(measures, Object.fromEntries(c.eligible.map((f) => [f, c.results[f].totalTax])), c.eligible, c.cheapest).top.slice(0, 3).map((r) => r.m);
  if (top.length) {
    L.push('');
    L.push(tr('ans.top_sparhebel'));
    for (const x of top) L.push(tr('ans.gilt_fuer_weniger_steuern_in', { title: x.title, type: x.type, form: NAME[x.form], effect: formatEur(x.effect), legalBasis: x.legalBasis }));
  }
  L.push('');
  L.push(tr('ans.annahmen_keine_kirchensteuer_keine_gewerbesteuerlichen'));
  L.push(disclaimer);
  return L.join('\n');
}
