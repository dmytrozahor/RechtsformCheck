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
import { tr } from '../../i18n';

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
  get label(): string { return tr('gm.gmbh_ug'); }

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
    if (salaryTotal > c.profit) w.push(tr('gm.das_geschaeftsfuehrergehalt_uebersteigt_den_gewinn'));
    const loanInt = i.shareholderLoanInterest, bankInt = i.bankInterest, interest = loanInt + bankInt;
    const hz = p.gewst.hinzurechnung;
    const hinz = hz.satz * Math.max(0, interest - hz.freibetrag);
    const pA = Math.max(0, c.profit - salaryTotal - interest);
    t.add(tr('gm.gewinn_vor_geschaeftsfuehrergehalt'), c.profit, '§8 KStG', tr('gm.ausgangsgroesse'), { provenance: 'user', expr: inp('profit', c.profit, tr('eu.gewinn')) });
    t.add(group ? tr('gm.geschaeftsfuehrergehaelter_je_gruender_in', { N: N }) : tr('gm.geschaeftsfuehrergehalt_betriebsausgabe'), salaryTotal, '§4 Abs. 4 EStG',
      tr('gm.mindert_den_gewinn_der_gmbh'),
      { provenance: 'calculated', expr: mul(inp('founders', N, tr('gm.gruender_innen'), 'int'), inp('gfSalary', o.gfSalary, tr('gm.gehalt_je_gruender_in'))),
        operands: [op(tr('gm.gruender_innen'), String(N), ctx?.provenance?.founders ?? 'user'), op(tr('gm.gehalt_je_gruender_in'), e2(o.gfSalary), ctx?.provenance?.gfSalary ?? 'user'), op(tr('gm.sozialversicherung'), tr('gm.keine'), 'assumption')] });
    if (interest > 0) t.add(tr('gm.zinsen_auf_darlehen_betriebsausgabe'), interest, '§4 Abs. 4 EStG', tr('gm.zinsen_fuer_gesellschafterdarlehen_und_bankdarlehen', { loanInt: e2(loanInt), bankInt: e2(bankInt) }),
      { expr: add(inp('shareholderLoanInterest', loanInt, tr('gm.zinsen_gesellschafterdarlehen')), inp('bankInterest', bankInt, tr('gm.zinsen_bankdarlehen'))) });
    t.add(tr('gm.gewinn_der_gmbh_nach_gehalt'), pA, '§8 KStG', tr('gm.bemessungsgrundlage_fuer_gewerbesteuer_und_koerperschaftsteuer'),
      { expr: max(sub(calc(c.profit, tr('eu.gewinn')), calc(salaryTotal, tr('gm.gehaelter')), calc(interest, tr('eu.zinsen'))), zero()) });

    const g = calcGewSt(pA, 0, c.hebesatz, p, hinz);
    if (hinz > 0) t.add(tr('gm.hinzurechnung_finanzierungsentgelte'), hinz, '§8 Nr. 1 GewStG', tr('gm.von_der_summe_der_zinsen'),
      { expr: mul(law(hz.satz, tr('eu.satz'), '§8 Nr. 1 GewStG', 'pct'), max(sub(calc(interest, tr('eu.zinsen')), law(hz.freibetrag, tr('eu.freibetrag'), '§8 Nr. 1 GewStG')), zero())) });
    t.add(tr('eu.steuermessbetrag'), g.messbetrag, '§11 GewStG', tr('gm.kein_freibetrag_fuer_kapitalgesellschaften_gewerbeertrag'),
      { expr: mul(law(p.gewst.messzahl, tr('eu.messzahl'), '§11 Abs. 2 GewStG', 'pct'), floor100(add(calc(pA, tr('gm.gewinn_nach_gehalt')), calc(hinz, tr('gm.hinzurechnung'))))) });
    t.add(tr('eu.gewerbesteuer'), g.gewst, '§16 GewStG', tr('gm.messbetrag_hebesatz_der_gemeinde'),
      { key: 'gewst', expr: mul(calc(g.messbetrag, tr('eu.messbetrag')), inp('hebesatz', c.hebesatz / 100, tr('eu.hebesatz'), 'pct')) });
    const { kst, soli: soliKst } = calcKst(pA, p);
    t.add(tr('gm.koerperschaftsteuer'), kst, '§23 KStG', tr('gm.die_gmbh_zahlt_auf_ihren', { rate: pc(p.kst.rate) }),
      { key: 'kst', expr: mul(law(p.kst.rate, tr('eu.satz'), '§23 Abs. 1 KStG', 'pct', true), calc(pA, tr('eu.gewinn'))) });
    t.add(tr('gm.solidaritaetszuschlag_auf_kst'), soliKst, '§4 SolZG', tr('gm.5_5_der_koerperschaftsteuer_ohne'),
      { key: 'soliKst', expr: mul(law(p.soli.rate, tr('eu.satz'), '§4 SolZG', 'pct'), calc(kst, tr('gm.kst'))) });
    const afterTax = pA - g.gewst - kst - soliKst;
    t.add(tr('gm.gewinn_der_gmbh_nach_steuern'), afterTax, '§ 23 KStG i. V. m. § 11 GewStG', tr('gm.was_nach_gewerbesteuer_kst_und'),
      { expr: sub(calc(pA, tr('gm.gewinn_nach_gehalt')), calc(g.gewst, tr('eu.gewst')), calc(kst, tr('gm.kst')), calc(soliKst, tr('eu.soli'))) });
    const dividend = afterTax * o.payoutRatio;
    const retained = afterTax - dividend;
    const divEach = dividend / N;
    t.add(tr('gm.ausschuettung', { payoutRatio: Math.round(o.payoutRatio * 100) }), dividend, '§20 Abs. 1 Nr. 1 EStG', tr('gm.der_ausgeschuettete_teil_wird_beim', { group: group ? tr('gm.er_wird_gleichmaessig_auf_die') : '' }),
      { expr: mul(calc(afterTax, tr('gm.gewinn_nach_steuern')), inp('payoutRatio', o.payoutRatio, tr('gm.ausschuettung_2'), 'pct')) });
    t.add(tr('gm.im_unternehmen_verbleibend_thesaurierung'), retained, tr('gm.gewinnverwendung_29_gmbhg'), tr('gm.einbehaltener_gewinn_bleibt_in_der'),
      { expr: sub(calc(afterTax, tr('gm.gewinn_nach_steuern')), calc(dividend, tr('gm.ausschuettung_2'))), operands: [op(tr('gm.gewinn_nach_steuern'), e2(afterTax), 'calculated'), op(tr('gm.weitere_besteuerung'), tr('gm.keine'), 'assumption')] });

    const salaryIncome = Math.max(0, o.gfSalary - p.arbeitnehmerPauschbetrag);
    if (o.gfSalary > 0) { t.levelNext('personal'); t.add(group ? tr('gm.einkuenfte_aus_nichtselbstaendiger_arbeit_je') : tr('gm.einkuenfte_aus_nichtselbstaendiger_arbeit'), salaryIncome, '§9a EStG', tr('gm.gehalt_abzueglich_arbeitnehmer_pauschbetrag'),
      { expr: max(sub(inp('gfSalary', o.gfSalary, tr('gm.gehalt')), law(p.arbeitnehmerPauschbetrag, tr('gm.pauschbetrag'), '§9a EStG')), zero()) }); }

    const intEach = loanInt / N;
    const A = gmbhPersonal(i, p, 'abgeltung', divEach, intEach);
    const T = gmbhPersonal(i, p, 'teileinkuenfte', divEach, intEach);
    const used: DividendMethodUsed = o.dividendMethod === 'auto' ? (T.total < A.total ? 'teileinkuenfte' : 'abgeltung') : o.dividendMethod;
    const P = used === 'abgeltung' ? A : T;

    if (o.dividendMethod === 'auto' && dividend > 0) {
      t.levelNext('personal'); t.add(tr('gm.guenstigerpruefung', { abgeltung: used === 'abgeltung' ? tr('gm.abgeltungsteuer') : tr('gm.teileinkuenfteverfahren') }), P.total, '§32d Abs. 2 Nr. 3 EStG',
        tr('gm.bei_einer_beteiligung_ab_25', { group: group ? ' ' + tr('gm.je_gruender_in_gerechnet') : '' }),
        { expr: fn(used === 'abgeltung' ? tr('gm.abgeltungsteuer') : tr('gm.teileinkuenfteverfahren'), P.total, calc(A.total, tr('gm.abgeltungsteuer')), calc(T.total, tr('gm.teileinkuenfte'))),
          operands: [op(tr('gm.abgeltungsteuer'), e2(A.total), 'calculated'), op(tr('gm.teileinkuenfteverfahren'), e2(T.total), 'calculated'), op(tr('gm.beteiligung_25'), tr('gm.angenommen'), 'assumption', '§32d Abs. 2 Nr. 3 EStG')], });
    }
    if (used === 'abgeltung') {
      const pb = sparerPauschbetrag(joint, p);
      t.levelNext('personal'); t.add(tr('gm.kapitalertraege_nach_sparer_pauschbetrag'), P.base, '§20 Abs. 9 EStG', tr('gm.von_der_ausschuettung_bleibt_der', { group: group ? ' ' + tr('ans.je_gruender_in') : '' }),
        { expr: max(sub(calc(divEach, tr('gm.ausschuettung_2')), law(pb, tr('gm.sparer_pauschbetrag'), '§20 Abs. 9 EStG')), zero()) });
      t.levelNext('personal'); t.add(tr('gm.abgeltungsteuer'), P.abg * N, '§32d Abs. 1 EStG', tr('gm.pauschal_25_auf_die_dividende'),
        { key: 'abgeltung', expr: mul(inp('founders', N, tr('gm.gruender_innen'), 'int'), law(p.kap.abgeltung, tr('eu.satz'), '§32d Abs. 1 EStG', 'pct'), calc(P.base, tr('gm.kapitalertraege'))) });
      t.add(tr('gm.soli_auf_abgeltungsteuer'), P.soliAbg * N, '§3 SolZG', tr('gm.vereinfachung_5_5_ohne_freigrenze'),
        { key: 'soliAbgeltung', expr: mul(law(p.soli.rate, tr('eu.satz'), '§4 SolZG', 'pct'), calc(P.abg * N, tr('gm.abgeltungsteuer'))),
          operands: [op(tr('eu.satz'), pc(p.soli.rate), 'law', '§4 SolZG'), op(tr('gm.abgeltungsteuer'), e2(P.abg * N), 'calculated'), op(tr('eu.freigrenze'), tr('gm.ignoriert'), 'assumption', '§3 SolZG')] });
    } else {
      t.levelNext('personal'); t.add(tr('gm.steuerpflichtiger_teil_der_dividende'), teileinkuenfteAnteil(divEach, p), '§3 Nr. 40 EStG', tr('gm.40_der_dividende_sind_steuerfrei'),
        { expr: mul(law(p.kap.teileinkuenfte, tr('eu.anteil'), '§3 Nr. 40 EStG', 'pct'), calc(divEach, tr('gm.ausschuettung_je_gruender_in'))) });
    }
    t.levelNext('personal'); t.add(group ? tr('gm.zve_je_gruender_in') : tr('gm.zve_des_gesellschafters'), P.zvE, '§2 Abs. 5 EStG', tr('gm.gehalt_nach_pauschbetrag_plus_weitere') + (used === 'teileinkuenfte' ? ' ' + tr('gm.plus_60_der_dividende') : '.'),
      { key: 'zvE', expr: max(sub(add(calc(salaryIncome, tr('gm.gehalt_netto')), inp('otherIncome', c.otherIncome, tr('eu.weitere_einkuenfte')),
          ...(intEach > 0 ? [calc(intEach, tr('gm.darlehenszinsen'))] : []),
          ...(used === 'teileinkuenfte' ? [calc(teileinkuenfteAnteil(divEach, p), tr('gm.60_dividende'))] : [])), inp('deductions', c.deductions, tr('eu.abzuege'))), zero()) });
    const ex = estTarifExplained(P.zvE, joint, p);
    t.add(tr('gm.zone', { group: group ? tr('gm.est_je_gruender_in') : tr('gm.einkommensteuer_des_gesellschafters'), zone: ex.zone }), P.est, joint ? '§32a Abs. 1, 5 EStG' : '§32a Abs. 1 EStG', tr('gm.persoenliche_einkommensteuer_auf_gehalt_und'),
      { expr: fn(tr('eu.est_32a'), P.est, calc(P.zvE, 'zvE')), detail: ex.formula, tex: ex.tex, key: group ? undefined : 'est' });
    const fg = joint ? p.soli.freigrenzeJoint : p.soli.freigrenzeSingle;
    t.add(group ? tr('gm.soli_auf_est_je_gruender') : tr('gm.soli_auf_est'), P.soliEst, '§3 SolZG', tr('gm.mit_freigrenze_und_milderungszone'),
      { expr: fn(tr('eu.soli_3_solzg'), P.soliEst, calc(P.est, tr('eu.est')), law(fg, tr('eu.freigrenze'), '§3 Abs. 3 SolZG'), law(p.soli.rate, tr('eu.satz'), '§4 SolZG', 'pct')), key: group ? undefined : 'soliEst' });
    if (group) {
      t.add(tr('gm.est_aller_gruender_innen'), P.est * N, '§32a EStG', tr('gm.summe_ueber_alle_gruender_innen'), { key: 'est', expr: mul(inp('founders', N, tr('gm.gruender_innen'), 'int'), calc(P.est, tr('gm.est_je_gruender_in'))) });
      t.add(tr('gm.soli_auf_est_aller_gruender'), P.soliEst * N, '§3 SolZG', tr('gm.summe_ueber_alle_gruender_innen'), { key: 'soliEst', expr: mul(inp('founders', N, tr('gm.gruender_innen'), 'int'), calc(P.soliEst, tr('gm.soli_je_gruender_in'))) });
    }

    taxes.gewst = g.gewst; taxes.kst = kst; taxes.soliKst = soliKst;
    taxes.est = P.est * N; taxes.soliEst = P.soliEst * N; taxes.abgeltung = P.abg * N; taxes.soliAbgeltung = P.soliAbg * N;
    const total = g.gewst + kst + soliKst + P.total * N;
    t.add(tr('eu.steuerbelastung_gesamt'), total, tr('eu.summe_der_einzelsteuern'), tr('gm.gesellschaftsebene_gewst_kst_soli_plus'),
      { key: 'total', expr: add(calc(g.gewst, tr('eu.gewst')), calc(kst, tr('gm.kst')), calc(soliKst, tr('gm.soli_kst')), calc(P.total * N, tr('gm.gesellschafterebene'))) });

    const companyTax = g.gewst + kst + soliKst;
    const retainedRate = pA > 0 ? companyTax / pA : 0;
    let distributedRate: number | null = null;
    if (pA > 0 && dividend > 0) {
      const marginal = (P.total - gmbhPersonal(i, p, used, 0, intEach).total) * N;
      distributedRate = (companyTax * o.payoutRatio + marginal) / (pA * o.payoutRatio);
    }
    t.levelNext('total'); t.add(tr('gm.belastung_des_einbehaltenen_gewinns'), retainedRate, tr('gm.summe_der_gesellschaftssteuern_gewinn'), tr('gm.nur_gesellschaftsebene_im_verhaeltnis_zum'),
      { unit: 'percent', expr: div(add(calc(g.gewst, tr('eu.gewst')), calc(kst, tr('gm.kst')), calc(soliKst, tr('eu.soli'))), calc(pA, tr('gm.gewinn_nach_gehalt'))) });
    if (distributedRate !== null) { t.levelNext('total'); t.add(tr('gm.belastung_des_ausgeschuetteten_gewinns'), distributedRate, tr('gm.gesellschafts_plus_gesellschafterebene'), tr('gm.gesellschaftsebene_plus_zusaetzliche_steuer_beim'),
      { unit: 'percent' }); }

    if (salaryTotal > 0 && o.gfSalary > 150000) w.push(tr('gm.hohes_gehalt_angemessenheit_pruefen_verdeckte'));
    const net = N * (o.gfSalary + divEach + c.otherIncome - P.total) + loanInt;
    const r = finish('GMBH', i, t.build(), taxes, w, net, retained, {
      gewst: tr('gm.die_gmbh_ist_selbst_gewerbesteuerpflichtig'),
      kst: tr('gm.die_gmbh_ist_eine_eigene', { rate: pc(p.kst.rate) }),
      soliKst: tr('gm.auf_die_koerperschaftsteuer_fallen_5'),
      est: tr('gm.die_gmbh_zahlt_auf_den'),
      soliEst: tr('gm.soli_auf_die_persoenliche_est'),
      abgeltung: tr('gm.ausgeschuettete_gewinne_werden_beim_gesellschafter'),
      soliAbgeltung: tr('gm.auf_die_abgeltungsteuer_werden_5'),
    }, { dividend, dividendMethodUsed: used, gmbhBurden: { distributedRate, retainedRate }, founders: N, otherIncomeTotal: N * c.otherIncome });
    r.formulas.netToOwner = tr('gm.gehalt_dividende_weitere_einkuenfte_persoenliche', { N: N > 1 ? `${N} × ` : '', gfSalary: e2(o.gfSalary), divEach: e2(divEach), otherIncome: e2(c.otherIncome), total: e2(P.total), net: e2(net) });
    r.formulas.retainedInCompany = tr('gm.gewinn_nach_steuern_ausschuettung', { afterTax: e2(afterTax), dividend: e2(dividend), retained: e2(retained) });
    r.info = [tr('gm.ug_haftungsbeschraenkt_25_gesetzliche_ruecklage')];
    return r;
  }
}
