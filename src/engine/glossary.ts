export interface GlossaryEntry { term: string; definition: string; lawRef?: string }

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'zvE', definition: 'Zu versteuerndes Einkommen: Einkünfte minus Abzüge (z. B. Sonderausgaben). Darauf wird der Einkommensteuertarif angewendet.', lawRef: '§2 Abs. 5 EStG' },
  { term: 'Messbetrag', definition: 'Vom Finanzamt festgesetzter Zwischenwert der Gewerbesteuer: 3,5 % des Gewerbeertrags (nach Freibetrag, auf 100 € abgerundet).', lawRef: '§11 GewStG' },
  { term: 'Hebesatz', definition: 'Prozentsatz, den die Gemeinde auf den Messbetrag anwendet. Er bestimmt die Gewerbesteuer und liegt mindestens bei 200 %.', lawRef: '§16 GewStG' },
  { term: 'Freibetrag', definition: 'Betrag, der steuerfrei bleibt. Bei der Gewerbesteuer: 24.500 € für Einzelunternehmen und Personengesellschaften, keiner für die GmbH.', lawRef: '§11 Abs. 1 GewStG' },
  { term: '§35-Anrechnung', definition: 'Pauschale Anrechnung der Gewerbesteuer auf die Einkommensteuer (bis zum 4-Fachen des Messbetrags). Mildert die Doppelbelastung bei Personenunternehmen.', lawRef: '§35 EStG' },
  { term: 'Teileinkünfteverfahren', definition: 'Dividenden sind zu 40 % steuerfrei; 60 % werden mit dem persönlichen Steuersatz besteuert. Wahlrecht ab 25 % Beteiligung.', lawRef: '§3 Nr. 40 EStG, §32d Abs. 2 Nr. 3 EStG' },
  { term: 'Abgeltungsteuer', definition: 'Pauschale Steuer von 25 % auf Kapitalerträge (zuzüglich Soli), nach Abzug des Sparer-Pauschbetrags.', lawRef: '§32d Abs. 1 EStG' },
  { term: 'Thesaurierung', definition: 'Gewinn bleibt in der Gesellschaft statt ausgeschüttet zu werden. Die zweite Steuerstufe beim Gesellschafter entfällt zunächst.' },
  { term: 'Break-even', definition: 'Der Gewinn, ab dem die GmbH in der Summe weniger Steuern zahlt als das gewerbliche Einzelunternehmen.' },
];

export interface InputHelp { title: string; text: string; lawRef?: string }
export const INPUT_HELP: Record<string, InputHelp> = {
  profit: { title: 'Gewinn vor Steuern', text: 'Betriebseinnahmen minus Betriebsausgaben. Bei der GmbH: vor Abzug des Geschäftsführergehalts. Typisch für Gründer: 30.000 bis 150.000 €.', lawRef: '§4 Abs. 3 EStG' },
  activity: { title: 'Art der Tätigkeit', text: 'Freiberufler (Ärzte, Berater, Ingenieure, …) zahlen keine Gewerbesteuer. Das bestimmt, welche Rechtsformen verglichen werden.', lawRef: '§18 EStG' },
  hebesatz: { title: 'Hebesatz', text: 'Gewerbesteuersatz Ihrer Gemeinde. Typisch 350 bis 500 %, mindestens 200 %. Wählen Sie eine Vorlage oder geben Sie den Wert ein.', lawRef: '§16 GewStG' },
  assessment: { title: 'Veranlagung', text: 'Einzelveranlagung: Grundtarif. Zusammenveranlagung (Ehepaare): Splittingtarif – das halbe Einkommen wird besteuert, die Steuer verdoppelt. Der Partner hat hier keine eigenen Einkünfte.', lawRef: '§32a Abs. 5 EStG' },
  otherIncome: { title: 'Weitere Einkünfte', text: 'Andere positive Einkünfte des Inhabers (z. B. Gehalt). Sie erhöhen das zu versteuernde Einkommen und damit den Steuersatz.', lawRef: '§2 EStG' },
  deductions: { title: 'Sonderausgaben und Belastungen', text: 'Pauschaler Betrag, der das zu versteuernde Einkommen senkt (z. B. Vorsorgeaufwendungen, Spenden).', lawRef: '§§10, 33 EStG' },
  founders: { title: 'Anzahl Gründer:innen', text: 'Die Rechtsform wird immer für eine feste Gründergruppe gewählt: Bei 1 Person vergleichen wir Einzelunternehmen und GmbH, ab 2 Personen Personengesellschaft und GmbH. Gewinn, Gehalt und Dividende werden gleichmäßig verteilt; persönliche Angaben gelten je Person.', lawRef: '§15 Abs. 1 Nr. 2 EStG' },
  plannedInvestment: { title: 'Geplante Investition', text: 'Anschaffungskosten beweglicher Wirtschaftsgüter in den nächsten 3 Jahren. Grundlage für den Investitionsabzugsbetrag (50 %, max. 200.000 €).', lawRef: '§7g EStG' },
  investmentAmount: { title: 'Anschaffung dieses Jahr', text: 'Anschaffungskosten eines beweglichen Wirtschaftsguts, das Sie jetzt kaufen. Grundlage für die degressive AfA (Anschaffung 1.7.2025 bis 31.12.2027).', lawRef: '§7 Abs. 2 EStG' },
  usefulLife: { title: 'Nutzungsdauer', text: 'Betriebsgewöhnliche Nutzungsdauer in Jahren laut AfA-Tabelle, z. B. 5 für Computer-Hardware-Ausstattung, 8 für Maschinen.', lawRef: '§7 EStG' },
  salaryCap: { title: 'Gehaltsgrenze', text: 'Höchstgehalt je Gründer:in, das der Optimierer vorschlagen darf (Angemessenheit). 0 bedeutet keine eigene Grenze; dann gilt die Faustregel (Gehälter höchstens 50 % des Gewinns). Eine eingetragene Grenze überschreibt die Faustregel.', lawRef: '§8 Abs. 3 S. 2 KStG' },
  profitGrowth: { title: 'Gewinnwachstum', text: 'Jährliche Veränderung des Gewinns für die mittel- und langfristige Sicht. Standard 3 %.' },
  discountRate: { title: 'Kalkulationszins', text: 'Zinssatz zur Berechnung des Barwerts: Steuern, die später fällig werden, zählen weniger. Standard 5 %.' },
  investmentYear: { title: 'Investitionsjahr', text: 'Jahr, in dem die geplante Investition umgesetzt wird. Der Investitionsabzugsbetrag wird dann gewinnerhöhend aufgelöst.', lawRef: '§7g Abs. 2 EStG' },
  distributeAtEnd: { title: 'Schlussausschüttung', text: 'Am Ende des Zeitraums werden alle in der GmbH belassenen Gewinne ausgeschüttet und besteuert. Ohne Haken bleiben sie unbesteuert im Unternehmen.', lawRef: '§20 Abs. 1 Nr. 1 EStG' },
  gfSalary: { title: 'Geschäftsführergehalt', text: 'Betriebsausgabe der GmbH, beim Gesellschafter Einkommen aus nichtselbständiger Arbeit. Annahme: keine Sozialversicherung (beherrschender Gesellschafter-Geschäftsführer).', lawRef: '§19 EStG' },
  capitalNeed: { title: 'Kapitalbedarf', text: 'So viel Geld braucht das Unternehmen (z. B. für Investitionen). Es kann aus Eigenkapital, einem Gesellschafterdarlehen oder einem Bankdarlehen kommen. 0 bedeutet: keine Finanzierungsbetrachtung.' },
  loanShare: { title: 'Anteil Gesellschafterdarlehen', text: 'Teil des Kapitalbedarfs, den die Gesellschafter der GmbH als Darlehen geben. Die Zinsen mindern den Gewinn der GmbH; beim Gesellschafter werden sie mit dem persönlichen Steuersatz besteuert (ab 10 % Beteiligung).', lawRef: '§32d Abs. 2 Nr. 1 Buchst. b EStG' },
  bankShare: { title: 'Anteil Bankdarlehen', text: 'Teil des Kapitalbedarfs, der von der Bank kommt. Die Zinsen sind Betriebsausgaben und mindern die Steuer.', lawRef: '§4 Abs. 4 EStG' },
  loanInterestRate: { title: 'Zins Gesellschafterdarlehen', text: 'Der Zins muss fremdüblich sein, sonst droht eine verdeckte Gewinnausschüttung.', lawRef: '§8 Abs. 3 S. 2 KStG' },
  bankInterestRate: { title: 'Zins Bankdarlehen', text: 'Jahreszins des Bankdarlehens. Nach Steuern kostet er weniger: Zins × (1 − Steuersatz auf Unternehmensebene).' },
  retainedReturn: { title: 'Rendite einbehaltener Gewinne', text: 'Was das einbehaltene Geld in der GmbH jährlich einbringt. Diese Erträge werden bei der GmbH besteuert (Körperschaftsteuer, Soli, Gewerbesteuer). 0 % = keine Rendite.' },
  privateReturn: { title: 'Rendite privater Anlage', text: 'Was ausgeschüttetes oder entnommenes Geld privat einbringt (nach Steuern Abgeltungsteuer und Soli, Sparer-Pauschbetrag einmal im Jahr). Ohne eigene Eingabe wie die Rendite einbehaltener Gewinne. Nötig für den fairen Vermögensvergleich: Thesaurieren ist nur dann besser, wenn das Geld in der Firma mehr bringt als privat.' },
  retention34a: { title: 'Im Betrieb belassen', text: 'Anteil des Gewinns, der im Einzelunternehmen oder in der Personengesellschaft bleibt. Nur dieser Teil kann mit §34a EStG begünstigt besteuert werden (Satz 28,25 % bis 2027, dann sinkend bis 25 %).', lawRef: '§34a EStG' },
  payoutRatio: { title: 'Ausschüttung', text: 'Anteil des Gewinns nach Steuern, der an den Gesellschafter ausgeschüttet wird. Der Rest bleibt in der GmbH (Thesaurierung).', lawRef: '§20 Abs. 1 Nr. 1 EStG' },
  dividendMethod: { title: 'Besteuerung der Dividende', text: 'Abgeltungsteuer: pauschal 25 %. Teileinkünfteverfahren: 60 % der Dividende zum persönlichen Satz. „Automatisch“ wählt die günstigere Variante (Beteiligung ≥ 25 % angenommen).', lawRef: '§32d EStG' },
};
