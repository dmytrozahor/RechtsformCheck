import { formatEur2 } from './format';

export const e2 = formatEur2;
const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pf = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 });
const nfx = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 4 });
export const n0 = (v: number) => nf0.format(v);
export const n2 = (v: number) => nf2.format(v);
export const nx = (v: number) => nfx.format(v);
export const pc = (v: number) => pf.format(v).replace(/\u00a0/g, ' ');
/** Hebesatz given in percent points (450 → "450 %") */
export const hs = (v: number) => `${nf0.format(v)} %`;

/** "1.942,50 €" -> KaTeX "1\,942{,}50\ €" */
export const texNum = (s: string) =>
  s.replace(/\u00a0/g, ' ').replace(/,/g, '{,}').replace(/\./g, '\\,').replace(/ €/g, '\\,\\text{EUR}').replace(/ ?%/g, '\\,\\%');
export const texText = (s: string) =>
  `\\text{${s.replace(/([&%$#_{}])/g, '\\$1').replace(/€/g, 'EUR').replace(/§/g, '\\S\\,').replace(/[–—]/g, '-').replace(/≈/g, '$\\approx$').replace(/×/g, '$\\times$')}}`;
