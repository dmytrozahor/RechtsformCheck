import type { TaxParams } from '../types';

export const PARAMS_2026: TaxParams = {
  year: 2026,
  est: {
    grundfreibetrag: 12348,
    zones: [
      { kind: 'zero', upTo: 12348 },
      { kind: 'poly', upTo: 17799, from: 12348, a: 914.51, b: 1400, c: 0 },
      { kind: 'poly', upTo: 69878, from: 17799, a: 173.1, b: 2397, c: 1034.87 },
      { kind: 'linear', upTo: 277825, rate: 0.42, sub: 11135.63 },
      { kind: 'linear', upTo: Number.POSITIVE_INFINITY, rate: 0.45, sub: 19470.38 },
    ],
  },
  soli: { rate: 0.055, freigrenzeSingle: 20350, freigrenzeJoint: 40700, milderung: 0.119 },
  gewst: { messzahl: 0.035, freibetragNatPers: 24500, faktor35: 4.0, mindestHebesatz: 200,
    /** §8 Nr. 1 GewStG: 25 % der Summe der Finanzierungsentgelte über dem Freibetrag */
    hinzurechnung: { satz: 0.25, freibetrag: 200000 } },
  kst: { rate: 0.15 },
  kap: { abgeltung: 0.25, sparerPauschbetragSingle: 1000, sparerPauschbetragJoint: 2000, teileinkuenfte: 0.6 },
  arbeitnehmerPauschbetrag: 1230,
  iab: { rate: 0.5, max: 200000, gewinngrenze: 200000 },
  afaDegressiv: { rate: 0.3, faktor: 3 },
  par34a: { rate: 0.2825, nachsteuer: 0.25 },
  heuristics: {
    gfSalaryShare: {
      value: 0.5, provenance: 'assumption',
      label: 'Faustregel, keine feste Grenze – Einzelfall (Fremdvergleich) entscheidet',
      source: 'Faustregel aus der BFH-Rechtsprechung zur Angemessenheit: Nach Abzug der Geschäftsführerbezüge soll der GmbH ein Jahresüberschuss vor Ertragsteuern mindestens in gleicher Höhe verbleiben (50 %-Grenze bei Gewinntantiemen, BFH I R 50/94). Keine gesetzliche Grenze.',
    },
  },
};
