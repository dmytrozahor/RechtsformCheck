import { useMemo } from 'react';
import type { LegalForm, Provenance, TaxKey } from './engine';
import type { Msg } from './i18n';
import { useT } from './i18n/react';

export const FORM_COLOR: Record<LegalForm, string> = {
  EU_GEWERBE: 'var(--form-eu-gewerbe)',
  EU_FREIBERUF: 'var(--form-freiberufler)',
  PERSG: 'var(--form-persg)',
  GMBH: 'var(--form-gmbh)',
};

const TAX_COLOR: Record<TaxKey, string> = {
  gewst: 'var(--tax-gewst)', est: 'var(--tax-est)', soliEst: 'var(--tax-soli)', kst: 'var(--tax-kst)',
  soliKst: 'var(--tax-soli)', abgeltung: 'var(--tax-abgeltung)', soliAbgeltung: 'var(--tax-soli)',
};
const TAX_ORDER: TaxKey[] = ['gewst', 'est', 'soliEst', 'kst', 'soliKst', 'abgeltung', 'soliAbgeltung'];
const PROV_ORDER: Provenance[] = ['user', 'default', 'preset', 'law', 'assumption', 'calculated'];

export interface Labels {
  form: Record<LegalForm, string>;
  taxRows: { key: TaxKey; label: string; color: string }[];
  provLabel: Record<Provenance, string>;
  provMeaning: Record<Provenance, string>;
  risk: Record<'niedrig' | 'mittel' | 'hoch', string>;
  type: Record<'dauerhaft' | 'Stundung', string>;
}

export function labelsFor(t: Msg): Labels {
  return {
    form: { EU_GEWERBE: t('lbl.form.eu_gewerbe'), EU_FREIBERUF: t('lbl.form.eu_freiberuf'), PERSG: t('lbl.form.persg'), GMBH: t('lbl.form.gmbh') },
    taxRows: TAX_ORDER.map((key) => ({ key, label: t(`lbl.tax.${key}` as const), color: TAX_COLOR[key] })),
    provLabel: Object.fromEntries(PROV_ORDER.map((p) => [p, t(`lbl.prov.${p}` as const)])) as Record<Provenance, string>,
    provMeaning: Object.fromEntries(PROV_ORDER.map((p) => [p, t(`lbl.provm.${p}` as const)])) as Record<Provenance, string>,
    type: { dauerhaft: t('ms.type.dauerhaft'), Stundung: t('ms.stundung') },
    risk: { niedrig: t('lbl.risk.niedrig'), mittel: t('lbl.risk.mittel'), hoch: t('lbl.risk.hoch') },
  };
}
export const useLabels = (): Labels => { const t = useT(); return useMemo(() => labelsFor(t), [t]); };
