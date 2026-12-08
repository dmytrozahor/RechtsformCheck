import { formatEur2 } from './format';
import { getLang, LOCALES } from '../i18n';
import type { Lang } from '../i18n';

export const e2 = (v: number): string => formatEur2(v);
interface Nf { nf0: Intl.NumberFormat; nf2: Intl.NumberFormat; pf: Intl.NumberFormat; nfx: Intl.NumberFormat; group: string; decimal: string }
const cache: Partial<Record<Lang, Nf>> = {};
function nf(): Nf {
  const lang = getLang();
  let f = cache[lang];
  if (!f) {
    const l = LOCALES[lang];
    const parts = new Intl.NumberFormat(l, { useGrouping: true, minimumFractionDigits: 1 }).formatToParts(1234567.5);
    f = {
      nf0: new Intl.NumberFormat(l, { maximumFractionDigits: 0 }),
      nf2: new Intl.NumberFormat(l, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      pf: new Intl.NumberFormat(l, { style: 'percent', maximumFractionDigits: 2 }),
      nfx: new Intl.NumberFormat(l, { maximumFractionDigits: 4 }),
      group: parts.find((x) => x.type === 'group')?.value ?? ',',
      decimal: parts.find((x) => x.type === 'decimal')?.value ?? '.',
    };
    cache[lang] = f;
  }
  return f;
}
export const n0 = (v: number) => nf().nf0.format(v);
export const n2 = (v: number) => nf().nf2.format(v);
export const nx = (v: number) => nf().nfx.format(v);
export const pc = (v: number) => nf().pf.format(v).replace(/\u00a0/g, ' ');
/** Hebesatz given in percent points (450 → "450 %") */
export const hs = (v: number) => `${nf().nf0.format(v)} %`;

/** Formatted number -> KaTeX: locale group separator -> thin space, decimal separator in braces (no extra space), € -> EUR. */
export const texNum = (s: string) => {
  const { group, decimal } = nf();
  const eur = /€|EUR/.test(s);
  const body = s.replace(/€|EUR/g, '').replace(/^[\s\u00a0\u202f]+|[\s\u00a0\u202f]+$/g, '');
  const out = Array.from(body).map((c) => {
    if (c === decimal) return `{${c}}`;
    if (c === group || c === '\u00a0' || c === '\u202f') return '\\,';
    if (c === '%') return '\\,\\%';
    return c;
  }).join('').replace(/[ ]\\,\\%/, '\\,\\%');
  return eur ? `${out}\\,\\text{EUR}` : out;
};
export const texText = (s: string) =>
  `\\text{${s.replace(/([&%$#_{}])/g, '\\$1').replace(/€/g, 'EUR').replace(/§/g, '\\S\\,').replace(/[–—]/g, '-').replace(/≈/g, '$\\approx$').replace(/×/g, '$\\times$')}}`;
