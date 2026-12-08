import { getLang, LOCALES } from '../i18n';

/** Percent with at most one decimal, in the active locale ("12,5 %", en: "12.5%"). */
export const pctLabel = (v: number) => new Intl.NumberFormat(LOCALES[getLang()], { style: 'percent', maximumFractionDigits: 1 }).format(v);
