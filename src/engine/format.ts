const eur0 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct1 = new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const num2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatEur = (v: number): string => eur0.format(v);
export const formatEur2 = (v: number): string => eur2.format(v);
export const formatPercent = (v: number): string => pct1.format(v);
export const formatNumber2 = (v: number): string => num2.format(v);
export const formatCompactEur = (v: number): string =>
  Math.abs(v) >= 1000 ? `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(v / 1000)} Tsd. €` : eur0.format(v);
