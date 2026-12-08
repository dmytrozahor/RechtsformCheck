import { estTarifExplained } from '../est';
import { soliOnEst } from '../soli';
import { calcGewSt } from '../gewst';
import { StepTrail } from '../StepTrail';
import { add, div, floor100, fn, max, min, mul, sub, zero } from '../expr';
import { n0 } from '../text';
import type { CalcContext, CommonInputs, Inputs, LegalForm, Result, TaxParams } from '../types';
import type { LegalFormCalculator } from './types';
import { emptyTaxes, finish, leaves, sanitize } from './common';

const NOTES_COMMON = {
  kst: 'Einzelunternehmer sind keine Körperschaft – es fällt keine Körperschaftsteuer an.',
  soliKst: 'Ohne Körperschaftsteuer auch kein Soli darauf.',
  abgeltung: 'Entnahmen aus dem eigenen Betrieb sind keine Kapitalerträge – keine Abgeltungsteuer.',
  soliAbgeltung: 'Ohne Abgeltungsteuer kein Soli darauf.',
};

/** Shared by Einzelunternehmen and Freiberufler (n = 1) and by the PersG strategy (n owners, equal split). */
export function calcOwners(raw: Inputs, p: TaxParams, gewerblich: boolean, n: number, form: LegalForm, ctx?: CalcContext): Result {
  const { inputs: i0, warnings } = sanitize(raw, p);
  const bankInt = i0.bankInterest;
  const i: Inputs = bankInt > 0 ? { ...i0, profit: Math.max(0, i0.profit - bankInt) } : i0;
  const c: CommonInputs = i;
  const joint = c.assessment === 'joint';
  const { law, calc, inp } = leaves(p, ctx);
  const t = new StepTrail(ctx?.lean);
  const taxes = emptyTaxes();
  const group = n > 1;
  if (bankInt > 0) t.add('Zinsen Bankdarlehen (Betriebsausgabe)', bankInt, '§4 Abs. 4 EStG', 'Betriebliche Darlehenszinsen mindern den Gewinn; die gewerbesteuerliche Hinzurechnung (§8 Nr. 1 GewStG) ist hier vereinfacht nicht modelliert.',
    { provenance: 'user', expr: inp('bankInterest', bankInt, 'Zinsen') });

  t.add(group ? 'Gewinn der Gesellschaft' : 'Gewinn vor Steuern', c.profit, gewerblich ? '§15 EStG' : '§18 EStG',
    gewerblich ? 'Einkünfte aus Gewerbebetrieb.' : 'Einkünfte aus selbständiger Arbeit; keine Gewerbesteuer.',
    { provenance: 'user', expr: inp('profit', c.profit, 'Gewinn') });

  let mess = 0;
  let gewst = 0;
  if (gewerblich) {
    const g = calcGewSt(c.profit, p.gewst.freibetragNatPers, c.hebesatz, p);
    mess = g.messbetrag; gewst = g.gewst;
    t.add('Gewerbeertrag nach Freibetrag, abgerundet auf 100 €', g.abgerundet, '§11 Abs. 1 GewStG',
      `Vom Gewinn wird der Freibetrag abgezogen${group ? ' (einmal je Gesellschaft, nicht je Gesellschafter)' : ''}; der Rest wird auf volle 100 € abgerundet.`,
      { expr: floor100(max(sub(calc(c.profit, 'Gewinn'), law(g.freibetrag, 'Freibetrag', '§11 Abs. 1 Nr. 1 GewStG')), zero())) });
    t.add('Steuermessbetrag', g.messbetrag, '§11 Abs. 2 GewStG', 'Das Finanzamt wendet auf den Gewerbeertrag die Steuermesszahl von 3,5 % an.',
      { expr: mul(law(p.gewst.messzahl, 'Messzahl', '§11 Abs. 2 GewStG', 'pct'), calc(g.abgerundet, 'Gewerbeertrag')) });
    t.add('Gewerbesteuer', g.gewst, '§16 GewStG', 'Die Gemeinde multipliziert den Messbetrag mit ihrem Hebesatz. Die GewSt ist keine abzugsfähige Betriebsausgabe.',
      { key: 'gewst', expr: mul(calc(g.messbetrag, 'Messbetrag'), inp('hebesatz', c.hebesatz / 100, 'Hebesatz', 'pct')) });
    taxes.gewst = g.gewst;
  }

  const share = c.profit / n;
  if (group) t.add(`Gewinnanteil je Gesellschafter (${n})`, share, '§15 Abs. 1 Nr. 2 EStG', 'Gleichmäßige Verteilung.',
    { expr: div(calc(c.profit, 'Gewinn'), inp('founders', n, 'Gesellschafter', 'int')) });
  const zvE = Math.max(0, share + c.otherIncome - c.deductions);
  t.add(group ? 'zvE je Gesellschafter' : 'Zu versteuerndes Einkommen (zvE)', zvE, '§2 Abs. 5 EStG',
    `Gewinn${group ? 'santeil' : ''} plus weitere Einkünfte minus Abzüge${group ? '; für jeden Gesellschafter gleich angesetzt' : ''}. ${joint ? 'Zusammenveranlagung: Splittingtarif.' : 'Einzelveranlagung: Grundtarif.'}`,
    { expr: max(sub(add(calc(share, group ? 'Anteil' : 'Gewinn'), inp('otherIncome', c.otherIncome, 'Weitere Einkünfte')), inp('deductions', c.deductions, 'Abzüge')), zero()) });
  const est = estTarifExplained(zvE, joint, p);
  t.add(`Tarifliche Einkommensteuer${group ? ' je Gesellschafter' : ''} (Zone ${est.zone})`, est.est, joint ? '§32a Abs. 1, 5 EStG' : '§32a Abs. 1 EStG',
    'Die Steuer steigt mit dem Einkommen (Progression); Ergebnis auf volle Euro abgerundet.',
    { expr: fn('ESt §32a', est.est, calc(zvE, 'zvE')), detail: est.formula, tex: est.tex });

  let credit = 0;
  if (gewerblich) {
    const summe = share + c.otherIncome;
    const a = (p.gewst.faktor35 * mess) / n;
    const b = gewst / n;
    const cap = summe > 0 ? (est.est * share) / summe : 0;
    credit = Math.max(0, Math.min(a, b, cap));
    t.add(group ? '§35-Anrechnung je Gesellschafter' : 'Anrechnung der Gewerbesteuer (§35 EStG)', credit, '§35 EStG',
      'Ein Teil der Gewerbesteuer wird auf die Einkommensteuer angerechnet, damit Gewinn nicht doppelt belastet wird.',
      { key: 'par35Credit',
        expr: max(min(div(mul(law(p.gewst.faktor35, 'Faktor', '§35 Abs. 1 EStG', 'num'), calc(mess, 'Messbetrag')), inp('founders', n, 'Gesellschafter', 'int')),
          calc(b, 'GewSt-Anteil'),
          summe > 0 ? div(mul(calc(est.est, 'ESt'), calc(share, 'gewerbl. Einkünfte')), calc(summe, 'Summe der Einkünfte')) : zero()), zero()) });
  }
  const estAfter = Math.max(0, est.est - credit);
  const fg = joint ? p.soli.freigrenzeJoint : p.soli.freigrenzeSingle;
  const soli = soliOnEst(estAfter, joint, p);
  t.add(group ? 'ESt je Gesellschafter nach Anrechnung' : 'Einkommensteuer nach Anrechnung', estAfter, gewerblich ? '§35 EStG' : '§32a EStG', 'Die tatsächlich festgesetzte Einkommensteuer.',
    { expr: max(sub(calc(est.est, 'Tarifliche ESt'), calc(credit, '§35-Anrechnung')), zero()) });
  t.add(group ? 'Soli je Gesellschafter' : 'Solidaritätszuschlag', soli, '§3 SolZG',
    'Soli fällt erst oberhalb der Freigrenze an und steigt dann langsam auf 5,5 % der ESt (Milderungszone). Er wird nach der §35-Anrechnung berechnet.',
    { expr: fn('Soli §3 SolZG', soli, calc(estAfter, 'ESt'), law(fg, 'Freigrenze', '§3 Abs. 3 SolZG'), law(p.soli.rate, 'Satz', '§4 SolZG', 'pct')),
      detail: estAfter <= fg ? `ESt ≤ Freigrenze → 0,00 €` : 'min(5,5 % × ESt; 11,9 % × (ESt − Freigrenze))' });

  taxes.est = estAfter * n; taxes.soliEst = soli * n; taxes.par35Credit = credit * n;
  if (group) {
    t.add('ESt aller Gesellschafter', estAfter * n, '§35 EStG', 'Summe über alle Gesellschafter.', { key: 'est', expr: mul(inp('founders', n, 'Gesellschafter', 'int'), calc(estAfter, 'ESt je Gesellschafter')) });
    t.add('Soli aller Gesellschafter', soli * n, '§3 SolZG', 'Summe über alle Gesellschafter.', { key: 'soliEst', expr: mul(inp('founders', n, 'Gesellschafter', 'int'), calc(soli, 'Soli je Gesellschafter')) });
  }
  const total = taxes.gewst + taxes.est + taxes.soliEst;
  t.add(group ? 'Steuerbelastung gesamt (alle Gesellschafter)' : 'Steuerbelastung gesamt', total, 'Summe der Einzelsteuern', 'Summe aller Steuern in dieser Rechtsform.',
    { key: 'total', expr: add(calc(taxes.gewst, 'GewSt'), calc(taxes.est, 'ESt'), calc(taxes.soliEst, 'Soli')) });

  const steps = t.build();
  if (!group) {
    // single person: the "nach Anrechnung" and Soli steps are the table sources
    for (const s of steps) {
      if (s.label === 'Einkommensteuer nach Anrechnung') s.key = 'est';
      if (s.label === 'Solidaritätszuschlag') s.key = 'soliEst';
    }
  }

  const w = [...warnings];
  if (c.otherIncome > 0) w.push(group
    ? 'Weitere Einkünfte werden je Gesellschafter angesetzt; die Steuer darauf ist in der Summe enthalten.'
    : 'Die ausgewiesene Steuer enthält auch die Steuer auf die weiteren Einkünfte (Progression); der Vergleich der Rechtsformen bleibt gültig.');
  const notes = gewerblich
    ? { ...NOTES_COMMON,
        gewst: `Gewerbliche Betriebe zahlen GewSt auf den Gewinn über dem Freibetrag von ${n0(p.gewst.freibetragNatPers)} €${group ? ' (einmal je Gesellschaft)' : ''}; sie wird zu einem großen Teil auf die ESt angerechnet.`,
        est: group ? `Jeder der ${n} Gesellschafter versteuert seinen Gewinnanteil persönlich – die Progression greift je Person.` : 'Der Inhaber versteuert den Gewinn direkt als eigenes Einkommen – je höher, desto höher der Steuersatz.',
        soliEst: 'Soli wird erst bei hoher ESt fällig (Freigrenze).' }
    : { ...NOTES_COMMON,
        gewst: 'Freiberufler (§18 EStG) sind von der Gewerbesteuer befreit.',
        est: group ? `Jeder der ${n} Gesellschafter versteuert seinen Gewinnanteil persönlich.` : 'Der Freiberufler versteuert den Gewinn direkt als eigenes Einkommen.',
        soliEst: 'Soli wird erst bei hoher ESt fällig (Freigrenze).' };
  const info = (!gewerblich && group)
    ? ['Freiberufliche Gesellschaft: Abfärbung beachten (§15 Abs. 3 Nr. 1 EStG): gewerbliche Nebentätigkeit macht alle Einkünfte gewerblich (BFH-Bagatellgrenze 3 % des Umsatzes und 24.500 €).']
    : [];
  const r = finish(form, i, steps, taxes, w, c.profit + n * c.otherIncome - total, 0, notes, { founders: n, otherIncomeTotal: n * c.otherIncome });
  r.info = info;
  return r;
}

export class EinzelunternehmenCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'EU_GEWERBE';
  readonly label = 'Einzelunternehmen (gewerblich)';
  calculate(i: Inputs, p: TaxParams, ctx?: CalcContext) { return calcOwners(i, p, true, 1, 'EU_GEWERBE', ctx); }
}
export class FreiberuflerCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'EU_FREIBERUF';
  readonly label = 'Freiberufler';
  calculate(i: Inputs, p: TaxParams, ctx?: CalcContext) { return calcOwners(i, p, false, 1, 'EU_FREIBERUF', ctx); }
}
