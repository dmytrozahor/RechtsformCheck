import { deMsg } from '../../i18n';
import type { Msg } from '../../i18n';
export interface HebesatzPreset { label: string; value: number; source: string }

/** Presets with provenance ("Vorlage"). Add municipalities here; the UI only renders this list. */
export const hebesatzPresetsFor = (tr: Msg): HebesatzPreset[] => [
  { label: tr('pre.karlsruhe'), value: 450, source: tr('pre.ihk_karlsruhe_stand_mai_2026') },
  { label: tr('pre.bad_schoenborn'), value: 360, source: tr('pre.gemeinde_hebesatz_vorlage') },
  { label: tr('pre.baden_baden'), value: 435, source: tr('pre.gemeinde_hebesatz_vorlage') },
  { label: tr('pre.mindesthebesatz'), value: 200, source: '§16 Abs. 4 GewStG' },
];
export const HEBESATZ_PRESETS = hebesatzPresetsFor(deMsg);
