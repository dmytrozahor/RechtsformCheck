import { breakEven } from './breakEven';
import { TaxParamsProvider } from './params';
import { formatEur } from './format';
import { pc } from './text';
import { optimizeSalary } from './optimizer/salary';
import { rankMeasures } from './optimizer/rank';
import type { Comparison } from './comparison';
import type { Inputs, LegalForm, TaxParams } from './types';
import type { MeasureResult } from './optimizer/types';

const NAME: Record<LegalForm, string> = {
  EU_GEWERBE: 'das Einzelunternehmen', EU_FREIBERUF: 'die freiberufliche Einzelpraxis', PERSG: 'die Personengesellschaft', GMBH: 'die GmbH / UG',
};
const NAME_ACC: Record<LegalForm, string> = {
  EU_GEWERBE: 'ein Einzelunternehmen', EU_FREIBERUF: 'eine freiberufliche Einzelpraxis', PERSG: 'eine Personengesellschaft', GMBH: 'eine GmbH',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Answer-first sentence (SPEC §9.7.2). Accounts for the salary-optimized GmbH. */
export function answerSentence(inputs: Inputs, c: Comparison, params: TaxParams = TaxParamsProvider.default()): string {
  const other = c.eligible.find((f) => f !== 'GMBH') ?? c.cheapest;
  const otherT = c.results[other].totalTax;
  const curG = c.results.GMBH.totalTax;
  const opt = optimizeSalary(inputs, params);
  const optG = Math.min(curG, opt.total);
  const who = inputs.founders > 1 ? ` (${inputs.founders} Gründer:innen gesamt)` : '';
  const profit = formatEur(inputs.profit);
  const perF = inputs.founders > 1 ? ' je Gründer:in' : '';
  const salaryDiffers = opt.total < curG - 0.5;
  let s: string;
  let best: LegalForm;
  if (optG < otherT - 0.5) {
    best = 'GMBH';
    if (curG < otherT - 0.5) {
      s = `Bei ${profit} Gewinn${who} ist ${NAME.GMBH} günstiger: ${formatEur(curG)} Steuern, ${formatEur(otherT - curG)} weniger als ${NAME_ACC[other]}.`;
      if (salaryDiffers) s += ` Mit optimiertem GF-Gehalt (${formatEur(opt.salary)}${perF}) sind es sogar nur ${formatEur(optG)} – Angemessenheit prüfen.`;
    } else {
      s = `Bei ${profit} Gewinn${who} wäre ${NAME.GMBH} mit optimiertem GF-Gehalt (${formatEur(opt.salary)}${perF}) günstiger: ${formatEur(optG)} Steuern, ${formatEur(otherT - optG)} weniger als ${NAME_ACC[other]} (${formatEur(otherT)}). Bei Ihren aktuellen Einstellungen ist dagegen ${NAME[other]} günstiger (GmbH: ${formatEur(curG)}) – Angemessenheit des Gehalts prüfen.`;
    }
  } else if (Math.abs(optG - otherT) <= 0.5) {
    best = other;
    s = `Bei ${profit} Gewinn${who} sind ${NAME[other]} und ${NAME.GMBH} gleich teuer: ${formatEur(otherT)} Steuern.`;
  } else {
    best = other;
    s = `Bei ${profit} Gewinn${who} ist ${NAME[other]} günstiger: ${formatEur(otherT)} Steuern, ${formatEur(optG - otherT)} weniger als ${NAME_ACC.GMBH}${salaryDiffers ? ' (auch mit optimiertem GF-Gehalt)' : ''}.`;
  }
  const be = breakEven(inputs, [20000, 500000], 10000, params, other, true);
  const pay = `bei ${Math.round(inputs.payoutRatio * 100)} % Ausschüttung`;
  const say = (r: { profit: number | null; status: string } | undefined, what: string) =>
    !r ? '' : r.status === 'found' ? `${what} ab ca. ${formatEur(Math.round(r.profit! / 1000) * 1000)}`
      : r.status === 'alreadyCheaper' ? `${what} bereits ab 20.000 €` : `${what} bis 500.000 € nicht`;
  const lead = best === 'GMBH' ? 'Die GmbH lohnt sich' : 'Eine GmbH lohnt sich';
  if (be.status === 'none' && be.optimized?.status === 'none') s += ` ${lead} im Bereich bis 500.000 € nicht – weder bei aktuellen Einstellungen noch mit optimiertem Gehalt (${pay}).`;
  else s += ` ${lead} ${say(be, 'bei aktuellen Einstellungen')}, ${say(be.optimized, 'mit optimiertem Gehalt')} (${pay}).`;
  return cap(s);
}

/** Questions for the tax adviser, generated from active measures and inputs (SPEC §9.7.6). */
export function adviserQuestions(inputs: Inputs, measures: MeasureResult[], params: TaxParams = TaxParamsProvider.default()): string[] {
  const q: string[] = [];
  const ids = new Set(measures.filter((m) => m.effect > 0.5).map((m) => m.id));
  const m = (id: string) => measures.find((x) => x.id === id);
  if (ids.has('gmbh-salary-split')) q.push(`Ist ein Geschäftsführergehalt von ${formatEur(m('gmbh-salary-split')!.changes?.gfSalary ?? inputs.gfSalary)} je Gründer:in angemessen (verdeckte Gewinnausschüttung, §8 Abs. 3 S. 2 KStG)? Wie wirkt sich die Sozialversicherung aus?`);
  if (inputs.plannedInvestment > 0) q.push(`Liegt der Gewinn ohne Investitionsabzugsbetrag unter ${formatEur(params.iab.gewinngrenze)} (§7g EStG), und ist die Investition in den nächsten 3 Jahren realistisch?`);
  if (inputs.investmentAmount > 0) q.push('Kommt für die geplante Anschaffung die degressive AfA (30 %) in Frage, und ist der Anschaffungszeitpunkt (1.7.2025–31.12.2027) gesichert?');
  if (ids.has('dividend-method') || inputs.payoutRatio > 0) q.push('Erfüllen wir die Voraussetzungen für die Option zum Teileinkünfteverfahren (§32d Abs. 2 Nr. 3 EStG)?');
  if (inputs.payoutRatio < 1) q.push('Wann und in welcher Höhe sollen Gewinne ausgeschüttet werden, und was kostet eine spätere Vollausschüttung?');
  if (inputs.founders > 1 && inputs.activity === 'freiberuflich') q.push('Besteht bei unserer freiberuflichen Gesellschaft ein Risiko der Abfärbung (§15 Abs. 3 Nr. 1 EStG)?');
  q.push('Welche einmaligen und laufenden Kosten verursacht ein Rechtsformwechsel (Gründung, Buchführung, Umwandlung nach UmwStG)?');
  if (inputs.hebesatz !== 200 && ids.has('standort')) q.push('Ist ein anderer Standort mit echter Geschäftsleitung und Betriebsstätte realistisch (kein Briefkastensitz)?');
  q.push('Welche Annahmen dieser Simulation (keine Kirchensteuer, keine Hinzurechnungen, keine Sozialversicherung) weichen in unserem Fall ab?');
  return q;
}

/** Plain-text summary for the clipboard (SPEC §9.7.6). */
export function buildSummary(inputs: Inputs, c: Comparison, measures: MeasureResult[], disclaimer: string, params: TaxParams = TaxParamsProvider.default()): string {
  const L: string[] = [];
  L.push('RechtsformCheck – Zusammenfassung (Steuerrecht 2026)');
  L.push('');
  L.push(answerSentence(inputs, c, params));
  L.push('');
  L.push('Angaben');
  L.push(`- Gewinn vor Steuern: ${formatEur(inputs.profit)}; Tätigkeit: ${inputs.activity}; Gründer:innen: ${inputs.founders}`);
  L.push(`- Hebesatz: ${inputs.hebesatz} %; Veranlagung: ${inputs.assessment === 'joint' ? 'Zusammen (Splitting)' : 'Einzeln'}`);
  L.push(`- GmbH: Gehalt ${formatEur(inputs.gfSalary)} je Gründer:in, Ausschüttung ${Math.round(inputs.payoutRatio * 100)} %`);
  L.push('');
  L.push('Steuern gesamt je Rechtsform');
  for (const f of c.eligible) L.push(`- ${cap(NAME[f])}: ${formatEur(c.results[f].totalTax)} (${pc(c.results[f].effectiveRate)} vom Gewinn)`);
  const top = rankMeasures(measures, Object.fromEntries(c.eligible.map((f) => [f, c.results[f].totalTax])), c.eligible, c.cheapest).top.slice(0, 3).map((r) => r.m);
  if (top.length) {
    L.push('');
    L.push('Top-Sparhebel');
    for (const x of top) L.push(`- ${x.title} (${x.type}, gilt für ${NAME[x.form]}): ${formatEur(x.effect)} weniger Steuern in diesem Jahr; ${x.legalBasis}`);
  }
  L.push('');
  L.push('Annahmen: keine Kirchensteuer, keine gewerbesteuerlichen Hinzurechnungen, keine Sozialversicherung für Gesellschafter-Geschäftsführer:innen, Gewinn gleichmäßig verteilt.');
  L.push(disclaimer);
  return L.join('\n');
}
