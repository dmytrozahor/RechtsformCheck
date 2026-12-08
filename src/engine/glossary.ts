import { deMsg } from '../i18n';
import type { Msg } from '../i18n';
export interface GlossaryEntry { term: string; definition: string; lawRef?: string }

export const glossaryFor = (tr: Msg): GlossaryEntry[] => [
  { term: 'zvE', definition: tr('gl.zu_versteuerndes_einkommen_einkuenfte_minus'), lawRef: '§2 Abs. 5 EStG' },
  { term: tr('eu.messbetrag'), definition: tr('gl.vom_finanzamt_festgesetzter_zwischenwert_der'), lawRef: '§11 GewStG' },
  { term: tr('eu.hebesatz'), definition: tr('gl.prozentsatz_den_die_gemeinde_auf'), lawRef: '§16 GewStG' },
  { term: tr('eu.freibetrag'), definition: tr('gl.betrag_der_steuerfrei_bleibt_bei'), lawRef: '§11 Abs. 1 GewStG' },
  { term: '§35-Anrechnung', definition: tr('gl.pauschale_anrechnung_der_gewerbesteuer_auf'), lawRef: '§35 EStG' },
  { term: tr('gm.teileinkuenfteverfahren'), definition: tr('gl.dividenden_sind_zu_40_steuerfrei'), lawRef: '§3 Nr. 40 EStG, §32d Abs. 2 Nr. 3 EStG' },
  { term: tr('gm.abgeltungsteuer'), definition: tr('gl.pauschale_steuer_von_25_auf'), lawRef: '§32d Abs. 1 EStG' },
  { term: tr('gl.thesaurierung'), definition: tr('gl.gewinn_bleibt_in_der_gesellschaft') },
  { term: tr('gl.break_even'), definition: tr('gl.der_gewinn_ab_dem_die') },
];

export interface InputHelp { title: string; text: string; lawRef?: string }
export const inputHelpFor = (tr: Msg): Record<string, InputHelp> => ({
  profit: { title: tr('eu.gewinn_vor_steuern'), text: tr('gl.betriebseinnahmen_minus_betriebsausgaben_bei_der'), lawRef: '§4 Abs. 3 EStG' },
  activity: { title: tr('gl.art_der_taetigkeit'), text: tr('gl.freiberufler_aerzte_berater_ingenieure_zahlen'), lawRef: '§18 EStG' },
  hebesatz: { title: tr('eu.hebesatz'), text: tr('gl.gewerbesteuersatz_ihrer_gemeinde_typisch_350'), lawRef: '§16 GewStG' },
  assessment: { title: tr('gl.veranlagung'), text: tr('gl.einzelveranlagung_grundtarif_zusammenveranlagung_ehepaare_splittingtarif'), lawRef: '§32a Abs. 5 EStG' },
  otherIncome: { title: tr('eu.weitere_einkuenfte'), text: tr('gl.andere_positive_einkuenfte_des_inhabers'), lawRef: '§2 EStG' },
  deductions: { title: tr('gl.sonderausgaben_und_belastungen'), text: tr('gl.pauschaler_betrag_der_das_zu'), lawRef: '§§10, 33 EStG' },
  founders: { title: tr('gl.anzahl_gruender_innen'), text: tr('gl.die_rechtsform_wird_immer_fuer'), lawRef: '§15 Abs. 1 Nr. 2 EStG' },
  plannedInvestment: { title: tr('ms.geplante_investition'), text: tr('gl.anschaffungskosten_beweglicher_wirtschaftsgueter_in_den'), lawRef: '§7g EStG' },
  investmentAmount: { title: tr('gl.anschaffung_dieses_jahr'), text: tr('gl.anschaffungskosten_eines_beweglichen_wirtschaftsguts_das'), lawRef: '§7 Abs. 2 EStG' },
  usefulLife: { title: tr('gl.nutzungsdauer'), text: tr('gl.betriebsgewoehnliche_nutzungsdauer_in_jahren_laut'), lawRef: '§7 EStG' },
  salaryCap: { title: tr('gl.gehaltsgrenze'), text: tr('gl.hoechstgehalt_je_gruender_in_das'), lawRef: '§8 Abs. 3 S. 2 KStG' },
  profitGrowth: { title: tr('gl.gewinnwachstum'), text: tr('gl.jaehrliche_veraenderung_des_gewinns_fuer') },
  discountRate: { title: tr('gl.kalkulationszins'), text: tr('gl.zinssatz_zur_berechnung_des_barwerts') },
  investmentYear: { title: tr('gl.investitionsjahr'), text: tr('gl.jahr_in_dem_die_geplante'), lawRef: '§7g Abs. 2 EStG' },
  distributeAtEnd: { title: tr('gl.schlussausschuettung'), text: tr('gl.am_ende_des_zeitraums_werden'), lawRef: '§20 Abs. 1 Nr. 1 EStG' },
  gfSalary: { title: tr('gl.geschaeftsfuehrergehalt'), text: tr('gl.betriebsausgabe_der_gmbh_beim_gesellschafter'), lawRef: '§19 EStG' },
  capitalNeed: { title: tr('gl.kapitalbedarf'), text: tr('gl.so_viel_geld_braucht_das') },
  loanShare: { title: tr('gl.anteil_gesellschafterdarlehen'), text: tr('gl.teil_des_kapitalbedarfs_den_die'), lawRef: '§32d Abs. 2 Nr. 1 Buchst. b EStG' },
  bankShare: { title: tr('gl.anteil_bankdarlehen'), text: tr('gl.teil_des_kapitalbedarfs_der_von'), lawRef: '§4 Abs. 4 EStG' },
  loanInterestRate: { title: tr('gl.zins_gesellschafterdarlehen'), text: tr('gl.der_zins_muss_fremdueblich_sein'), lawRef: '§8 Abs. 3 S. 2 KStG' },
  bankInterestRate: { title: tr('gl.zins_bankdarlehen'), text: tr('gl.jahreszins_des_bankdarlehens_nach_steuern') },
  retainedReturn: { title: tr('gl.rendite_einbehaltener_gewinne'), text: tr('gl.was_das_einbehaltene_geld_in') },
  privateReturn: { title: tr('gl.rendite_privater_anlage'), text: tr('gl.was_ausgeschuettetes_oder_entnommenes_geld') },
  retention34a: { title: tr('gl.im_betrieb_belassen'), text: tr('gl.anteil_des_gewinns_der_im'), lawRef: '§34a EStG' },
  payoutRatio: { title: tr('gm.ausschuettung_2'), text: tr('gl.anteil_des_gewinns_nach_steuern'), lawRef: '§20 Abs. 1 Nr. 1 EStG' },
  dividendMethod: { title: tr('gl.besteuerung_der_dividende'), text: tr('gl.abgeltungsteuer_pauschal_25_teileinkuenfteverfahren_60'), lawRef: '§32d EStG' },
});

export const GLOSSARY = glossaryFor(deMsg);
export const INPUT_HELP = inputHelpFor(deMsg);
