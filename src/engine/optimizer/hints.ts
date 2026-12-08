import { deMsg } from '../../i18n';
import type { Msg } from '../../i18n';
import type { HintMeasure } from './types';

/** Hint-only measures: no number, checklist with § and conditions. */
export const hintMeasuresFor = (tr: Msg): HintMeasure[] => [
  { id: 'par34a', title: tr('hint.thesaurierungsbeguenstigung_34a_estg'), legalBasis: '§34a EStG',
    checklist: [tr('hint.nur_fuer_nicht_entnommene_gewinne'), tr('hint.beguenstigter_satz_28_25_zuzueglich'), tr('hint.berechnung_ist_fuer_phase_2')] },
  { id: 'holding', title: tr('hint.holding_struktur_8b_kstg'), legalBasis: '§8b KStG, §9 Nr. 2a GewStG',
    checklist: [tr('hint.dividenden_von_kapitalgesellschaften_sind_bei'), tr('hint.gewerbesteuerliches_schachtelprivileg_ab_15_beteiligung'), tr('hint.lohnt_vor_allem_bei_reinvestition')] },
  { id: 'abfaerbung', title: tr('hint.abfaerbung_vermeiden_15_abs_3'), legalBasis: '§15 Abs. 3 Nr. 1 EStG',
    checklist: [tr('hint.eine_gewerbliche_nebentaetigkeit_macht_bei'), tr('hint.bfh_bagatellgrenze_hoechstens_3_des'), tr('hint.gewerbliche_taetigkeit_ggf_in_eine')] },
  { id: 'splitting', title: tr('hint.zusammenveranlagung_bei_ehe_26b_estg'), legalBasis: '§26b, §32a Abs. 5 EStG',
    checklist: [tr('hint.splittingtarif_halbiert_die_progression_bei'), tr('hint.im_rechner_ueber_veranlagung_waehlbar')] },
  { id: 'vorsorge', title: tr('hint.sonderausgaben_und_altersvorsorge'), legalBasis: '§10 EStG',
    checklist: [tr('hint.beitraege_zur_basisrente_und_weitere'), tr('hint.im_rechner_ueber_das_feld')] },
];
export const HINT_MEASURES = hintMeasuresFor(deMsg);
