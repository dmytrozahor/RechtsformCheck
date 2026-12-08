import type { HintMeasure } from './types';

/** Hint-only measures: no number, checklist with § and conditions. */
export const HINT_MEASURES: HintMeasure[] = [
  { id: 'par34a', title: 'Thesaurierungsbegünstigung (§34a EStG)', legalBasis: '§34a EStG',
    checklist: ['Nur für nicht entnommene Gewinne von Einzel- und Mitunternehmern (Antrag).', 'Begünstigter Satz 28,25 % zuzüglich Soli; Nachversteuerung 25 % bei Entnahme.', 'Berechnung ist für Phase 2 vorgesehen.'] },
  { id: 'holding', title: 'Holding-Struktur (§8b KStG)', legalBasis: '§8b KStG, §9 Nr. 2a GewStG',
    checklist: ['Dividenden von Kapitalgesellschaften sind bei der empfangenden Körperschaft zu 95 % steuerfrei (Beteiligung ab 10 %).', 'Gewerbesteuerliches Schachtelprivileg ab 15 % Beteiligung.', 'Lohnt vor allem bei Reinvestition der Gewinne; Gründungs- und Verwaltungskosten beachten.'] },
  { id: 'abfaerbung', title: 'Abfärbung vermeiden (§15 Abs. 3 Nr. 1 EStG)', legalBasis: '§15 Abs. 3 Nr. 1 EStG',
    checklist: ['Eine gewerbliche Nebentätigkeit macht bei Personengesellschaften alle Einkünfte gewerblich.', 'BFH-Bagatellgrenze: höchstens 3 % des Umsatzes und 24.500 €.', 'Gewerbliche Tätigkeit ggf. in eine eigene Gesellschaft auslagern.'] },
  { id: 'splitting', title: 'Zusammenveranlagung bei Ehe (§26b EStG)', legalBasis: '§26b, §32a Abs. 5 EStG',
    checklist: ['Splittingtarif halbiert die Progression bei ungleich verteilten Einkünften.', 'Im Rechner über „Veranlagung“ wählbar.'] },
  { id: 'vorsorge', title: 'Sonderausgaben und Altersvorsorge', legalBasis: '§10 EStG',
    checklist: ['Beiträge zur Basisrente und weitere Vorsorgeaufwendungen mindern das zu versteuernde Einkommen.', 'Im Rechner über das Feld „Abzüge“ abbildbar.'] },
];
