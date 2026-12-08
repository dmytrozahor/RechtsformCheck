import { estTarifExplained } from '../est';
import { soliOnEst } from '../soli';
import { calcGewSt } from '../gewst';
import { StepTrail } from '../StepTrail';
import { add, div, floor100, fn, max, min, mul, sub, zero } from '../expr';
import { n0 } from '../text';
import type { CalcContext, CommonInputs, Inputs, LegalForm, Result, TaxParams } from '../types';
import type { LegalFormCalculator } from './types';
import { emptyTaxes, finish, leaves, sanitize } from './common';
import { tr } from '../../i18n';

const NOTES_COMMON = {
  kst: tr('eu.einzelunternehmer_sind_keine_koerperschaft_es'),
  soliKst: tr('eu.ohne_koerperschaftsteuer_auch_kein_soli'),
  abgeltung: tr('eu.entnahmen_aus_dem_eigenen_betrieb'),
  soliAbgeltung: tr('eu.ohne_abgeltungsteuer_kein_soli_darauf'),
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
  if (bankInt > 0) t.add(tr('eu.zinsen_bankdarlehen_betriebsausgabe'), bankInt, '§4 Abs. 4 EStG', tr('eu.betriebliche_darlehenszinsen_mindern_den_gewinn'),
    { provenance: 'user', expr: inp('bankInterest', bankInt, tr('eu.zinsen')) });

  t.add(group ? tr('eu.gewinn_der_gesellschaft') : tr('eu.gewinn_vor_steuern'), c.profit, gewerblich ? '§15 EStG' : '§18 EStG',
    gewerblich ? tr('eu.einkuenfte_aus_gewerbebetrieb') : tr('eu.einkuenfte_aus_selbstaendiger_arbeit_keine'),
    { provenance: 'user', expr: inp('profit', c.profit, tr('eu.gewinn')) });

  let mess = 0;
  let gewst = 0;
  if (gewerblich) {
    const g = calcGewSt(c.profit, p.gewst.freibetragNatPers, c.hebesatz, p);
    mess = g.messbetrag; gewst = g.gewst;
    t.add(tr('eu.gewerbeertrag_nach_freibetrag_abgerundet_auf'), g.abgerundet, '§11 Abs. 1 GewStG',
      tr('eu.vom_gewinn_wird_der_freibetrag', { group: group ? ' ' + tr('eu.einmal_je_gesellschaft_nicht_je') : '' }),
      { expr: floor100(max(sub(calc(c.profit, tr('eu.gewinn')), law(g.freibetrag, tr('eu.freibetrag'), '§11 Abs. 1 Nr. 1 GewStG')), zero())) });
    t.add(tr('eu.steuermessbetrag'), g.messbetrag, '§11 Abs. 2 GewStG', tr('eu.das_finanzamt_wendet_auf_den'),
      { expr: mul(law(p.gewst.messzahl, tr('eu.messzahl'), '§11 Abs. 2 GewStG', 'pct'), calc(g.abgerundet, tr('eu.gewerbeertrag'))) });
    t.add(tr('eu.gewerbesteuer'), g.gewst, '§16 GewStG', tr('eu.die_gemeinde_multipliziert_den_messbetrag'),
      { key: 'gewst', expr: mul(calc(g.messbetrag, tr('eu.messbetrag')), inp('hebesatz', c.hebesatz / 100, tr('eu.hebesatz'), 'pct')) });
    taxes.gewst = g.gewst;
  }

  const share = c.profit / n;
  if (group) t.add(tr('eu.gewinnanteil_je_gesellschafter', { n: n }), share, '§15 Abs. 1 Nr. 2 EStG', tr('eu.gleichmaessige_verteilung'),
    { level: 'personal', expr: div(calc(c.profit, tr('eu.gewinn')), inp('founders', n, tr('eu.gesellschafter'), 'int')) });
  const zvE = Math.max(0, share + c.otherIncome - c.deductions);
  t.add(group ? tr('eu.zve_je_gesellschafter') : tr('eu.zu_versteuerndes_einkommen_zve'), zvE, '§2 Abs. 5 EStG',
    `${group ? tr('eu.gewinnanteil_plus_weitere_einkuenfte_minus') : tr('eu.gewinn_plus_weitere_einkuenfte_minus')} ${joint ? tr('eu.zusammenveranlagung_splittingtarif') : tr('eu.einzelveranlagung_grundtarif')}`,
    { level: 'personal', key: 'zvE', expr: max(sub(add(calc(share, group ? tr('eu.anteil') : tr('eu.gewinn')), inp('otherIncome', c.otherIncome, tr('eu.weitere_einkuenfte'))), inp('deductions', c.deductions, tr('eu.abzuege'))), zero()) });
  const est = estTarifExplained(zvE, joint, p);
  t.add(tr('eu.tarifliche_einkommensteuer_zone', { group: group ? ' ' + tr('eu.je_gesellschafter') : '', zone: est.zone }), est.est, joint ? '§32a Abs. 1, 5 EStG' : '§32a Abs. 1 EStG',
    tr('eu.die_steuer_steigt_mit_dem'),
    { expr: fn(tr('eu.est_32a'), est.est, calc(zvE, 'zvE')), detail: est.formula, tex: est.tex });

  let credit = 0;
  if (gewerblich) {
    const summe = share + c.otherIncome;
    const a = (p.gewst.faktor35 * mess) / n;
    const b = gewst / n;
    const cap = summe > 0 ? (est.est * share) / summe : 0;
    credit = Math.max(0, Math.min(a, b, cap));
    t.add(group ? '§35-Anrechnung je Gesellschafter' : tr('eu.anrechnung_der_gewerbesteuer_35_estg'), credit, '§35 EStG',
      tr('eu.ein_teil_der_gewerbesteuer_wird'),
      { key: 'par35Credit',
        expr: max(min(div(mul(law(p.gewst.faktor35, tr('eu.faktor'), '§35 Abs. 1 EStG', 'num'), calc(mess, tr('eu.messbetrag'))), inp('founders', n, tr('eu.gesellschafter'), 'int')),
          calc(b, tr('eu.gewst_anteil')),
          summe > 0 ? div(mul(calc(est.est, tr('eu.est')), calc(share, tr('eu.gewerbl_einkuenfte'))), calc(summe, tr('eu.summe_der_einkuenfte'))) : zero()), zero()) });
  }
  const estAfter = Math.max(0, est.est - credit);
  const fg = joint ? p.soli.freigrenzeJoint : p.soli.freigrenzeSingle;
  const soli = soliOnEst(estAfter, joint, p);
  t.add(group ? tr('eu.est_je_gesellschafter_nach_anrechnung') : tr('eu.einkommensteuer_nach_anrechnung'), estAfter, gewerblich ? '§35 EStG' : '§32a EStG', tr('eu.die_tatsaechlich_festgesetzte_einkommensteuer'),
    { key: group ? undefined : 'est', expr: max(sub(calc(est.est, tr('eu.tarifliche_est')), calc(credit, '§35-Anrechnung')), zero()) });
  t.add(group ? tr('eu.soli_je_gesellschafter') : tr('eu.solidaritaetszuschlag'), soli, '§3 SolZG',
    tr('eu.soli_faellt_erst_oberhalb_der'),
    { key: group ? undefined : 'soliEst', expr: fn(tr('eu.soli_3_solzg'), soli, calc(estAfter, tr('eu.est')), law(fg, tr('eu.freigrenze'), '§3 Abs. 3 SolZG'), law(p.soli.rate, tr('eu.satz'), '§4 SolZG', 'pct')),
      detail: estAfter <= fg ? tr('eu.est_freigrenze_0_00') : tr('eu.min_5_5_est_11') });

  taxes.est = estAfter * n; taxes.soliEst = soli * n; taxes.par35Credit = credit * n;
  if (group) {
    t.add(tr('eu.est_aller_gesellschafter'), estAfter * n, '§35 EStG', tr('eu.summe_ueber_alle_gesellschafter'), { key: 'est', expr: mul(inp('founders', n, tr('eu.gesellschafter'), 'int'), calc(estAfter, tr('eu.est_je_gesellschafter'))) });
    t.add(tr('eu.soli_aller_gesellschafter'), soli * n, '§3 SolZG', tr('eu.summe_ueber_alle_gesellschafter'), { key: 'soliEst', expr: mul(inp('founders', n, tr('eu.gesellschafter'), 'int'), calc(soli, tr('eu.soli_je_gesellschafter'))) });
  }
  const total = taxes.gewst + taxes.est + taxes.soliEst;
  t.add(group ? tr('eu.steuerbelastung_gesamt_alle_gesellschafter') : tr('eu.steuerbelastung_gesamt'), total, tr('eu.summe_der_einzelsteuern'), tr('eu.summe_aller_steuern_in_dieser'),
    { key: 'total', expr: add(calc(taxes.gewst, tr('eu.gewst')), calc(taxes.est, tr('eu.est')), calc(taxes.soliEst, tr('eu.soli'))) });

  const steps = t.build();

  const w = [...warnings];
  if (c.otherIncome > 0) w.push(group
    ? tr('eu.weitere_einkuenfte_werden_je_gesellschafter')
    : tr('eu.die_ausgewiesene_steuer_enthaelt_auch'));
  const notes = gewerblich
    ? { ...NOTES_COMMON,
        gewst: tr('eu.gewerbliche_betriebe_zahlen_gewst_auf', { freibetragNatPers: n0(p.gewst.freibetragNatPers), group: group ? ' ' + tr('eu.einmal_je_gesellschaft') : '' }),
        est: group ? tr('eu.jeder_der_gesellschafter_versteuert_seinen', { n: n }) : tr('eu.der_inhaber_versteuert_den_gewinn'),
        soliEst: tr('eu.soli_wird_erst_bei_hoher') }
    : { ...NOTES_COMMON,
        gewst: tr('eu.freiberufler_18_estg_sind_von'),
        est: group ? tr('eu.jeder_der_gesellschafter_versteuert_seinen_2', { n: n }) : tr('eu.der_freiberufler_versteuert_den_gewinn'),
        soliEst: tr('eu.soli_wird_erst_bei_hoher') };
  const info = (!gewerblich && group)
    ? [tr('eu.freiberufliche_gesellschaft_abfaerbung_beachten_15')]
    : [];
  const r = finish(form, i, steps, taxes, w, c.profit + n * c.otherIncome - total, 0, notes, { founders: n, otherIncomeTotal: n * c.otherIncome });
  r.info = info;
  return r;
}

export class EinzelunternehmenCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'EU_GEWERBE';
  get label(): string { return tr('eu.einzelunternehmen_gewerblich'); }
  calculate(i: Inputs, p: TaxParams, ctx?: CalcContext) { return calcOwners(i, p, true, 1, 'EU_GEWERBE', ctx); }
}
export class FreiberuflerCalculator implements LegalFormCalculator {
  readonly id: LegalForm = 'EU_FREIBERUF';
  get label(): string { return tr('eu.freiberufler'); }
  calculate(i: Inputs, p: TaxParams, ctx?: CalcContext) { return calcOwners(i, p, false, 1, 'EU_FREIBERUF', ctx); }
}
