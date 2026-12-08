import { getLang, LOCALES, tr } from '../i18n';
import type { Lang } from '../i18n';

/** Per-language Intl formatters (cached); always EUR, locale de-DE / en-GB / uk-UA (SPEC §9.8). */
interface Fmts { eur0: Intl.NumberFormat; eur2: Intl.NumberFormat; pct1: Intl.NumberFormat; num2: Intl.NumberFormat; int0: Intl.NumberFormat }
const cache: Partial<Record<Lang, Fmts>> = {};
function fmts(): Fmts {
  const lang = getLang();
  let f = cache[lang];
  if (!f) {
    const l = LOCALES[lang];
    f = {
      eur0: new Intl.NumberFormat(l, { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }),
      eur2: new Intl.NumberFormat(l, { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      pct1: new Intl.NumberFormat(l, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      num2: new Intl.NumberFormat(l, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      int0: new Intl.NumberFormat(l, { maximumFractionDigits: 0 }),
    };
    cache[lang] = f;
  }
  return f;
}

export const formatEur = (v: number): string => fmts().eur0.format(v);
export const formatEur2 = (v: number): string => fmts().eur2.format(v);
export const formatPercent = (v: number): string => fmts().pct1.format(v);
export const formatNumber2 = (v: number): string => fmts().num2.format(v);
export const formatCompactShort = (v: number): string =>
  Math.abs(v) >= 1000 ? tr('fmt.compact_short', { n: fmts().int0.format(v / 1000) }) : fmts().eur0.format(v);
export const formatCompactEur = (v: number): string =>
  Math.abs(v) >= 1000 ? tr('fmt.compact_eur', { n: fmts().int0.format(v / 1000) }) : fmts().eur0.format(v);
