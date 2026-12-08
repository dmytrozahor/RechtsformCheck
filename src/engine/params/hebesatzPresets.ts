export interface HebesatzPreset { label: string; value: number; source: string }

/** Presets with provenance ("Vorlage"). Add municipalities here; the UI only renders this list. */
export const HEBESATZ_PRESETS: HebesatzPreset[] = [
  { label: 'Karlsruhe', value: 450, source: 'IHK Karlsruhe, Stand Mai 2026' },
  { label: 'Bad Schönborn', value: 360, source: 'Gemeinde-Hebesatz (Vorlage)' },
  { label: 'Baden-Baden', value: 435, source: 'Gemeinde-Hebesatz (Vorlage)' },
  { label: 'Mindesthebesatz', value: 200, source: '§16 Abs. 4 GewStG' },
];
