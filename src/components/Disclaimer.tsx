export const DISCLAIMER_TEXT =
  'Simulation zu Lernzwecken. Keine Steuerberatung im Sinne des StBerG. Vereinfachte Berechnung – vor Entscheidungen Steuerberater:in konsultieren.';

export function Disclaimer({ variant }: { variant: 'inline' | 'footer' }) {
  return <p className={`disclaimer disclaimer--${variant}`} role="note">{DISCLAIMER_TEXT}</p>;
}
