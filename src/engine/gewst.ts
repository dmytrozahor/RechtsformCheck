import type { TaxParams } from './types';

export interface GewStBreakdown {
  ertragVorFreibetrag: number;
  freibetrag: number;
  ertragNachFreibetrag: number;
  abgerundet: number;
  messbetrag: number;
  gewst: number;
}

export function calcGewSt(
  gewinn: number,
  freibetrag: number,
  hebesatz: number,
  p: TaxParams,
  hinzurechnungen = 0, // Phase 2
  kuerzungen = 0, // Phase 2
): GewStBreakdown {
  const ertrag = gewinn + hinzurechnungen - kuerzungen;
  const nach = Math.max(0, ertrag - freibetrag);
  const abgerundet = Math.floor(nach / 100) * 100;
  const messbetrag = abgerundet * p.gewst.messzahl;
  return {
    ertragVorFreibetrag: ertrag,
    freibetrag,
    ertragNachFreibetrag: nach,
    abgerundet,
    messbetrag,
    gewst: (messbetrag * hebesatz) / 100,
  };
}
