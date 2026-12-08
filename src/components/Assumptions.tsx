import { Badge } from './Badge';

const ITEMS = [
  'Veranlagungsjahr 2026; Parameter in src/engine/params/2026.ts.',
  'Keine Kirchensteuer.',
  'Keine Hinzurechnungen und Kürzungen bei der Gewerbesteuer (§§8, 9 GewStG).',
  'Keine Sozialversicherung; der Geschäftsführer gilt als beherrschender Gesellschafter-Geschäftsführer.',
  'Personengesellschaft: gleichmäßige Gewinnverteilung; weitere Einkünfte und Abzüge gelten für jeden Gesellschafter gleich.',
  'Bei Zusammenveranlagung hat der Partner keine eigenen Einkünfte.',
  'Die Rechtsform wird immer für eine feste Gründergruppe verglichen: Zwei Personen mit einer Person zu vergleichen wäre nicht gleichwertig, weil der doppelte Grundfreibetrag die Personengesellschaft künstlich günstig machen würde.',
  'GmbH mit mehreren Gründer:innen: gleiche Anteile; Gehalt je Gründer:in; Dividende gleichmäßig verteilt; persönliche Angaben gelten je Person.',
  'Folgejahre: Tarif und Parameter 2026 fortgeschrieben (keine Inflationsanpassung); nur die Körperschaftsteuersätze folgen dem Gesetz (14/13/12/11 % in 2028–2031, 10 % ab 2032).',
  'Investitionsabzugsbetrag: vereinfacht als reine Stundung (Abzug 2026, Zurechnung im Investitionsjahr).',
  'GmbH: einbehaltener Gewinn wird nicht weiter besteuert; keine §34a-Thesaurierungsbegünstigung für Personenunternehmen.',
  'Teileinkünfteverfahren: Beteiligung von mindestens 25 % angenommen (§32d Abs. 2 Nr. 3 EStG).',
  'Soli auf Abgeltungsteuer pauschal 5,5 %, ohne Freigrenze.',
  'Freiberuflich: Personengesellschaft entfällt im Vergleich; eine Freiberufler-GmbH ist gewerbesteuerpflichtig.',
  'Keine Verlustverrechnung, kein Verlustvortrag; Sonderausgaben pauschal.',
];

export function Assumptions() {
  return (
    <section className="card" aria-labelledby="assump-h">
      <h2 id="assump-h">Annahmen und Vereinfachungen</h2>
      <ul className="assump">{ITEMS.map((t) => <li key={t}><Badge p="assumption" /> <span>{t}</span></li>)}</ul>
    </section>
  );
}
