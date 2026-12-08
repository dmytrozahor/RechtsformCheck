/** Four equal intervals with a "nice" step (1, 2, 2.5, 5 x 10^n). */
export function niceScale(v: number): { max: number; ticks: number[] } {
  const raw = Math.max(v, 1) / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  return { max: step * 4, ticks: [0, 1, 2, 3, 4].map((k) => k * step) };
}
