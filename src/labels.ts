import type { LegalForm, Provenance, TaxKey } from './engine';

export const FORM_LABEL: Record<LegalForm, string> = {
  EU_GEWERBE: 'Einzelunternehmen',
  EU_FREIBERUF: 'Freiberufler',
  PERSG: 'Personengesellschaft',
  GMBH: 'GmbH / UG',
};
export const FORM_COLOR: Record<LegalForm, string> = {
  EU_GEWERBE: 'var(--form-eu-gewerbe)',
  EU_FREIBERUF: 'var(--form-freiberufler)',
  PERSG: 'var(--form-persg)',
  GMBH: 'var(--form-gmbh)',
};

export const TAX_ROWS: { key: TaxKey; label: string; color: string }[] = [
  { key: 'gewst', label: 'Gewerbesteuer', color: 'var(--tax-gewst)' },
  { key: 'est', label: 'Einkommensteuer', color: 'var(--tax-est)' },
  { key: 'soliEst', label: 'Soli auf ESt', color: 'var(--tax-soli)' },
  { key: 'kst', label: 'Körperschaftsteuer', color: 'var(--tax-kst)' },
  { key: 'soliKst', label: 'Soli auf KSt', color: 'var(--tax-soli)' },
  { key: 'abgeltung', label: 'Abgeltungsteuer', color: 'var(--tax-abgeltung)' },
  { key: 'soliAbgeltung', label: 'Soli auf Abgeltungsteuer', color: 'var(--tax-soli)' },
];

export const PROV_LABEL: Record<Provenance, string> = {
  user: 'Eingabe', default: 'Standard', preset: 'Vorlage', law: 'Gesetz', assumption: 'Annahme', calculated: 'Berechnet',
};
export const PROV_MEANING: Record<Provenance, string> = {
  user: 'von Ihnen eingegeben',
  default: 'Standardwert, noch nicht geändert',
  preset: 'aus einer Vorlage mit externer Quelle, z. B. Hebesatz Karlsruhe (IHK 2026)',
  law: 'gesetzlicher Parameter mit §-Verweis',
  assumption: 'vereinfachende Annahme des Modells',
  calculated: 'vom Rechner berechnet',
};
