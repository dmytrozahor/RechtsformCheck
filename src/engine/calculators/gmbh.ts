import { estTarif, estTarifExplained } from '../est';
import { soliOnEst } from '../soli';
import { calcGewSt } from '../gewst';
import { calcKst } from '../kst';
import { calcAbgeltung, sparerPauschbetrag, teileinkuenfteAnteil } from '../kapitalertrag';
import { StepTrail, op } from '../StepTrail';
import { add, div, floor100, fn, max, mul, sub, zero } from '../expr';
import { e2, pc } from '../text';
import type { CalcContext, CommonInputs, GmbHOptions, Inputs, LegalForm, TaxParams } from '../types';
import type { LegalFormCalculator } from './types';
import { emptyTaxes, finish, leaves, sanitize } from './common';

export type DividendMethodUsed = 'abgeltung' | 'teileinkuenfte';

/** Personal-level taxes of ONE founder for a given dividend (per founder). */
/** interestEach: Zinsen aus einem Gesellschafterdarlehen je Gründer:in (Beteiligung ≥ 10 % → persönlicher Tarif, §32d Abs. 2 Nr. 1b EStG) */
export function gmbhPersonal(i: Inputs, p: TaxParams, method: DividendMethodUsed, divEach: number, interestEach = 0) {
  const joint = i.assessment === 'joint';
  const salaryIncome = Math.max(0, i.gfSalary - p.arbeitnehmerPauschbetrag);
  const ab = calcAbgeltung(divEach, joint, p);
  let zvE = salaryIncome + i.otherIncome - i.deductions + interestEach;
  const abg = method === 'abgeltung' ? ab.abg : 0;
  const soliAbg = method === 'abgeltung' ? ab.soli : 0;
  if (method === 'teileinkuenfte') zvE += teileinkuenfteAnteil(divEach, p);
  zvE = Math.max(0, zvE);
  const est = estTarif(zvE, joint, p);
  const soliEst = soliOnEst(est, joint, p);
  return { zvE, est, soliEst, abg, soliAbg, base: ab.base, salaryIncome, total: est + soliEst + abg + soliAbg };
}

/** Extra personal tax (whole group) if `extraDividend` (group total) is paid out on top of `baseDividend`, using the cheaper method. */
export function gmbhExtraDividendTax(raw: Inputs, p: TaxParams, baseDividend: number, extraDividend: number): number {
  const { inputs: i } = sanitize(raw, p);
  const n = i.founders;
  const total = (method: DividendMethodUsed, d: number) => n * gmbhPersonal(i, p, method, d / n, i.shareholderLoanInterest / n).total;
  const pick = (d: number): number => {
    if (i.dividendMethod === 'abgeltung') return total('abgeltung', d);
    if (i.dividendMethod === 'teileinkuenfte') return total('teileinkuenfte', d);
    return Math.min(total('abgeltung', d), total('teileinkuenfte', d));
  };
  return pick(baseDividend + extraDividend) - pick(baseDividend);
}

export class GmbHCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'GMBH';
  readonly label = 'GmbH / UG';

  calculate(raw: Inputs, p: TaxParams, ctx?: CalcContext) {
    const { inputs: i, warnings } = sanitize(raw, p);
    const c: CommonInputs = i;
    const o: GmbHOptions = i;
    const N = i.founders;
    const joint = c.assessment === 'joint';
    const { law, calc, inp } = leaves(p, ctx);
    const t = new StepTrail(ctx?.lean);
    const taxes = emptyTaxes();
    const w = [...warnings];
    const group = N > 1;

    const salaryTotal = o.gfSalary * N;
    if (salaryTotal > c.profit) w.push('Das Geschäftsführergehalt übersteigt den Gewinn; Verlustvortrag und -rücknahme sind nicht modelliert, der Gesellschaftsgewinn wird auf 0 gesetzt.');
    const loanInt = i.shareholderLoanInterest, bankInt = i.bankInterest, interest = loanInt + bankInt;
    const hz = p.gewst.hinzurechnung;
    const hinz = hz.satz * Math.max(0, interest - hz.freibetrag);
    const pA = Math.max(0, c.profit - salaryTotal - interest);
    t.add('Gewinn vor Geschäftsführergehalt', c.profit, '§8 KStG', 'Ausgangsgröße.', { provenance: 'user', expr: inp('profit', c.profit, 'Gewinn') });
    t.add(group ? `Geschäftsführergehälter (${N} × je Gründer:in)` : 'Geschäftsführergehalt (Betriebsausgabe)', salaryTotal, '§4 Abs. 4 EStG',
      'Mindert den Gewinn der GmbH und ist beim Gesellschafter Einkommen aus nichtselbständiger Arbeit. Annahme: keine Sozialversicherungspflicht (beherrschender Gesellschafter-Geschäftsführer).',
      { provenance: 'calculated', expr: mul(inp('founders', N, 'Gründer:innen', 'int'), inp('gfSalary', o.gfSalary, 'Gehalt je Gründer:in')),
        operands: [op('Gründer:innen', String(N), ctx?.provenance?.founders ?? 'user'), op('Gehalt je Gründer:in', e2(o.gfSalary), ctx?.provenance?.gfSalary ?? 'user'), op('Sozialversicherung', 'keine', 'assumption')] });
    if (interest > 0) t.add('Zinsen auf Darlehen (Betriebsausgabe)', interest, '§4 Abs. 4 EStG', `Zinsen für Gesellschafterdarlehen (${e2(loanInt)}) und Bankdarlehen (${e2(bankInt)}) mindern den Gewinn der GmbH.`,
      { expr: add(inp('shareholderLoanInterest', loanInt, 'Zinsen Gesellschafterdarlehen'), inp('bankInterest', bankInt, 'Zinsen Bankdarlehen')) });
    t.add('Gewinn der GmbH nach Gehalt', pA, '§8 KStG', 'Bemessungsgrundlage für Gewerbesteuer und Körperschaftsteuer (ohne Hinzurechnungen).',
      { expr: max(sub(calc(c.profit, 'Gewinn'), calc(salaryTotal, 'Gehälter'), calc(interest, 'Zinsen')), zero()) });

    const g = calcGewSt(pA, 0, c.hebesatz, p, hinz);
    if (hinz > 0) t.add('Hinzurechnung Finanzierungsentgelte', hinz, '§8 Nr. 1 GewStG', 'Von der Summe der Zinsen wird ein Freibetrag abgezogen; 25 % des Rests erhöhen den Gewerbeertrag.',
      { expr: mul(law(hz.satz, 'Satz', '§8 Nr. 1 GewStG', 'pct'), max(sub(calc(interest, 'Zinsen'), law(hz.freibetrag, 'Freibetrag', '§8 Nr. 1 GewStG')), zero())) });
    t.add('Steuermessbetrag', g.messbetrag, '§11 GewStG', 'Kein Freibetrag für Kapitalgesellschaften; Gewerbeertrag auf volle 100 € abgerundet, dann 3,5 %.',
      { expr: mul(law(p.gewst.messzahl, 'Messzahl', '§11 Abs. 2 GewStG', 'pct'), floor100(add(calc(pA, 'Gewinn nach Gehalt'), calc(hinz, 'Hinzurechnung')))) });
    t.add('Gewerbesteuer', g.gewst, '§16 GewStG', 'Messbetrag × Hebesatz der Gemeinde.',
      { key: 'gewst', expr: mul(calc(g.messbetrag, 'Messbetrag'), inp('hebesatz', c.hebesatz / 100, 'Hebesatz', 'pct')) });
    const { kst, soli: soliKst } = calcKst(pA, p);
    t.add('Körperschaftsteuer', kst, '§23 KStG', `Die GmbH zahlt ${pc(p.kst.rate)} auf ihren Gewinn; die GewSt mindert die Bemessungsgrundlage nicht (§4 Abs. 5b EStG).`,
      { key: 'kst', expr: mul(law(p.kst.rate, 'Satz', '§23 Abs. 1 KStG', 'pct', true), calc(pA, 'Gewinn')) });
    t.add('Solidaritätszuschlag auf KSt', soliKst, '§4 SolZG', '5,5 % der Körperschaftsteuer, ohne Freigrenze.',
      { key: 'soliKst', expr: mul(law(p.soli.rate, 'Satz', '§4 SolZG', 'pct'), calc(kst, 'KSt')) });
    const afterTax = pA - g.gewst - kst - soliKst;
    t.add('Gewinn der GmbH nach Steuern', afterTax, '§ 23 KStG i. V. m. § 11 GewStG', 'Was nach Gewerbesteuer, KSt und Soli übrig bleibt.',
      { expr: sub(calc(pA, 'Gewinn nach Gehalt'), calc(g.gewst, 'GewSt'), calc(kst, 'KSt'), calc(soliKst, 'Soli')) });
    const dividend = afterTax * o.payoutRatio;
    const retained = afterTax - dividend;
    const divEach = dividend / N;
    t.add(`Ausschüttung (${Math.round(o.payoutRatio * 100)} %)`, dividend, '§20 Abs. 1 Nr. 1 EStG', `Der ausgeschüttete Teil wird beim Gesellschafter nochmals besteuert${group ? '; er wird gleichmäßig auf die Gesellschafter verteilt' : ''}.`,
      { expr: mul(calc(afterTax, 'Gewinn nach Steuern'), inp('payoutRatio', o.payoutRatio, 'Ausschüttung', 'pct')) });
    t.add('Im Unternehmen verbleibend (Thesaurierung)', retained, 'Gewinnverwendung, § 29 GmbHG', 'Einbehaltener Gewinn bleibt in der GmbH; in der Einzeljahresbetrachtung nicht weiter besteuert.',
      { expr: sub(calc(afterTax, 'Gewinn nach Steuern'), calc(dividend, 'Ausschüttung')), operands: [op('Gewinn nach Steuern', e2(afterTax), 'calculated'), op('Weitere Besteuerung', 'keine', 'assumption')] });

    const salaryIncome = Math.max(0, o.gfSalary - p.arbeitnehmerPauschbetrag);
    if (o.gfSalary > 0) t.add(group ? 'Einkünfte aus nichtselbständiger Arbeit je Gründer:in' : 'Einkünfte aus nichtselbständiger Arbeit', salaryIncome, '§9a EStG', 'Gehalt abzüglich Arbeitnehmer-Pauschbetrag.',
      { expr: max(sub(inp('gfSalary', o.gfSalary, 'Gehalt'), law(p.arbeitnehmerPauschbetrag, 'Pauschbetrag', '§9a EStG')), zero()) });

    const intEach = loanInt / N;
    const A = gmbhPersonal(i, p, 'abgeltung', divEach, intEach);
    const T = gmbhPersonal(i, p, 'teileinkuenfte', divEach, intEach);
    const used: DividendMethodUsed = o.dividendMethod === 'auto' ? (T.total < A.total ? 'teileinkuenfte' : 'abgeltung') : o.dividendMethod;
    const P = used === 'abgeltung' ? A : T;

    if (o.dividendMethod === 'auto' && dividend > 0) {
      t.add(`Günstigerprüfung: ${used === 'abgeltung' ? 'Abgeltungsteuer' : 'Teileinkünfteverfahren'}`, P.total, '§32d Abs. 2 Nr. 3 EStG',
        `Bei einer Beteiligung ab 25 % kann der Gesellschafter statt der Abgeltungsteuer das Teileinkünfteverfahren wählen; das günstigere wird verwendet${group ? ' (je Gründer:in gerechnet)' : ''}.`,
        { expr: fn(used === 'abgeltung' ? 'Abgeltungsteuer' : 'Teileinkünfteverfahren', P.total, calc(A.total, 'Abgeltungsteuer'), calc(T.total, 'Teileinkünfte')),
          operands: [op('Abgeltungsteuer', e2(A.total), 'calculated'), op('Teileinkünfteverfahren', e2(T.total), 'calculated'), op('Beteiligung ≥ 25 %', 'angenommen', 'assumption', '§32d Abs. 2 Nr. 3 EStG')], });
    }
    if (used === 'abgeltung') {
      const pb = sparerPauschbetrag(joint, p);
      t.add('Kapitalerträge nach Sparer-Pauschbetrag', P.base, '§20 Abs. 9 EStG', `Von der Ausschüttung${group ? ' je Gründer:in' : ''} bleibt der Sparer-Pauschbetrag steuerfrei.`,
        { expr: max(sub(calc(divEach, 'Ausschüttung'), law(pb, 'Sparer-Pauschbetrag', '§20 Abs. 9 EStG')), zero()) });
      t.add('Abgeltungsteuer', P.abg * N, '§32d Abs. 1 EStG', 'Pauschal 25 % auf die Dividende, unabhängig vom persönlichen Steuersatz.',
        { key: 'abgeltung', expr: mul(inp('founders', N, 'Gründer:innen', 'int'), law(p.kap.abgeltung, 'Satz', '§32d Abs. 1 EStG', 'pct'), calc(P.base, 'Kapitalerträge')) });
      t.add('Soli auf Abgeltungsteuer', P.soliAbg * N, '§3 SolZG', 'Vereinfachung: 5,5 % ohne Freigrenze.',
        { key: 'soliAbgeltung', expr: mul(law(p.soli.rate, 'Satz', '§4 SolZG', 'pct'), calc(P.abg * N, 'Abgeltungsteuer')),
          operands: [op('Satz', pc(p.soli.rate), 'law', '§4 SolZG'), op('Abgeltungsteuer', e2(P.abg * N), 'calculated'), op('Freigrenze', 'ignoriert', 'assumption', '§3 SolZG')] });
    } else {
      t.add('Steuerpflichtiger Teil der Dividende', teileinkuenfteAnteil(divEach, p), '§3 Nr. 40 EStG', '40 % der Dividende sind steuerfrei, 60 % kommen zum Einkommen; kein Sparer-Pauschbetrag.',
        { expr: mul(law(p.kap.teileinkuenfte, 'Anteil', '§3 Nr. 40 EStG', 'pct'), calc(divEach, 'Ausschüttung je Gründer:in')) });
    }
    t.add(group ? 'zvE je Gründer:in' : 'zvE des Gesellschafters', P.zvE, '§2 Abs. 5 EStG', 'Gehalt (nach Pauschbetrag) plus weitere Einkünfte minus Abzüge' + (used === 'teileinkuenfte' ? ' plus 60 % der Dividende.' : '.'),
      { expr: max(sub(add(calc(salaryIncome, 'Gehalt netto'), inp('otherIncome', c.otherIncome, 'Weitere Einkünfte'),
          ...(intEach > 0 ? [calc(intEach, 'Darlehenszinsen')] : []),
          ...(used === 'teileinkuenfte' ? [calc(teileinkuenfteAnteil(divEach, p), '60 % Dividende')] : [])), inp('deductions', c.deductions, 'Abzüge')), zero()) });
    const ex = estTarifExplained(P.zvE, joint, p);
    t.add(`${group ? 'ESt je Gründer:in' : 'Einkommensteuer des Gesellschafters'} (Zone ${ex.zone})`, P.est, joint ? '§32a Abs. 1, 5 EStG' : '§32a Abs. 1 EStG', 'Persönliche Einkommensteuer auf Gehalt (und ggf. Teile der Dividende).',
      { expr: fn('ESt §32a', P.est, calc(P.zvE, 'zvE')), detail: ex.formula, tex: ex.tex, key: group ? undefined : 'est' });
    const fg = joint ? p.soli.freigrenzeJoint : p.soli.freigrenzeSingle;
    t.add(group ? 'Soli auf ESt je Gründer:in' : 'Soli auf ESt', P.soliEst, '§3 SolZG', 'Mit Freigrenze und Milderungszone.',
      { expr: fn('Soli §3 SolZG', P.soliEst, calc(P.est, 'ESt'), law(fg, 'Freigrenze', '§3 Abs. 3 SolZG'), law(p.soli.rate, 'Satz', '§4 SolZG', 'pct')), key: group ? undefined : 'soliEst' });
    if (group) {
      t.add('ESt aller Gründer:innen', P.est * N, '§32a EStG', 'Summe über alle Gründer:innen.', { key: 'est', expr: mul(inp('founders', N, 'Gründer:innen', 'int'), calc(P.est, 'ESt je Gründer:in')) });
      t.add('Soli auf ESt aller Gründer:innen', P.soliEst * N, '§3 SolZG', 'Summe über alle Gründer:innen.', { key: 'soliEst', expr: mul(inp('founders', N, 'Gründer:innen', 'int'), calc(P.soliEst, 'Soli je Gründer:in')) });
    }

    taxes.gewst = g.gewst; taxes.kst = kst; taxes.soliKst = soliKst;
    taxes.est = P.est * N; taxes.soliEst = P.soliEst * N; taxes.abgeltung = P.abg * N; taxes.soliAbgeltung = P.soliAbg * N;
    const total = g.gewst + kst + soliKst + P.total * N;
    t.add('Steuerbelastung gesamt', total, 'Summe der Einzelsteuern', 'Gesellschaftsebene (GewSt, KSt, Soli) plus Gesellschafterebene (ESt, Abgeltungsteuer, Soli).',
      { key: 'total', expr: add(calc(g.gewst, 'GewSt'), calc(kst, 'KSt'), calc(soliKst, 'Soli KSt'), calc(P.total * N, 'Gesellschafterebene')) });

    const companyTax = g.gewst + kst + soliKst;
    const retainedRate = pA > 0 ? companyTax / pA : 0;
    let distributedRate: number | null = null;
    if (pA > 0 && dividend > 0) {
      const marginal = (P.total - gmbhPersonal(i, p, used, 0, intEach).total) * N;
      distributedRate = (companyTax * o.payoutRatio + marginal) / (pA * o.payoutRatio);
    }
    t.add('Belastung des einbehaltenen Gewinns', retainedRate, 'Summe der Gesellschaftssteuern ÷ Gewinn', 'Nur Gesellschaftsebene im Verhältnis zum Gewinn nach Gehalt.',
      { unit: 'percent', expr: div(add(calc(g.gewst, 'GewSt'), calc(kst, 'KSt'), calc(soliKst, 'Soli')), calc(pA, 'Gewinn nach Gehalt')) });
    if (distributedRate !== null) t.add('Belastung des ausgeschütteten Gewinns', distributedRate, 'Gesellschafts- plus Gesellschafterebene', 'Gesellschaftsebene plus zusätzliche Steuer beim Gesellschafter durch die Ausschüttung.',
      { unit: 'percent' });

    if (salaryTotal > 0 && o.gfSalary > 150000) w.push('Hohes Gehalt: Angemessenheit prüfen (verdeckte Gewinnausschüttung, §8 Abs. 3 S. 2 KStG).');
    const net = N * (o.gfSalary + divEach + c.otherIncome - P.total) + loanInt;
    const r = finish('GMBH', i, t.build(), taxes, w, net, retained, {
      gewst: 'Die GmbH ist selbst gewerbesteuerpflichtig – ohne Freibetrag, ab dem ersten Euro Gewinn.',
      kst: `Die GmbH ist eine eigene Steuerpflichtige und zahlt ${pc(p.kst.rate)} Körperschaftsteuer auf ihren Gewinn.`,
      soliKst: 'Auf die Körperschaftsteuer fallen 5,5 % Soli an, ohne Freigrenze.',
      est: 'Die GmbH zahlt auf den Gewinn keine ESt. ESt fällt nur beim Gesellschafter an: auf das Gehalt und, beim Teileinkünfteverfahren, auf 60 % der Dividende.',
      soliEst: 'Soli auf die persönliche ESt, erst oberhalb der Freigrenze.',
      abgeltung: 'Ausgeschüttete Gewinne werden beim Gesellschafter pauschal mit 25 % besteuert (zweite Besteuerungsstufe).',
      soliAbgeltung: 'Auf die Abgeltungsteuer werden 5,5 % Soli erhoben (vereinfacht ohne Freigrenze).',
    }, { dividend, dividendMethodUsed: used, gmbhBurden: { distributedRate, retainedRate }, founders: N, otherIncomeTotal: N * c.otherIncome });
    r.formulas.netToOwner = `${N > 1 ? `${N} × ` : ''}(Gehalt ${e2(o.gfSalary)} + Dividende ${e2(divEach)} + weitere Einkünfte ${e2(c.otherIncome)} − persönliche Steuern ${e2(P.total)}) = ${e2(net)}`;
    r.formulas.retainedInCompany = `Gewinn nach Steuern ${e2(afterTax)} − Ausschüttung ${e2(dividend)} = ${e2(retained)}`;
    r.info = ['UG (haftungsbeschränkt): 25 % gesetzliche Rücklage bis Stammkapital 25 000 € (§5a Abs. 3 GmbHG); begrenzt die mögliche Ausschüttung.'];
    return r;
  }
}
