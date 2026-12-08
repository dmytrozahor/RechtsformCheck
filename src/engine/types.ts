export type LegalForm = 'EU_GEWERBE' | 'EU_FREIBERUF' | 'PERSG' | 'GMBH';
export type Assessment = 'single' | 'joint';
export type DividendMethod = 'auto' | 'abgeltung' | 'teileinkuenfte';

export const LEGAL_FORMS: LegalForm[] = ['EU_GEWERBE', 'EU_FREIBERUF', 'PERSG', 'GMBH'];

export interface EstZoneZero { kind: 'zero'; upTo: number }
/** (a*u + b)*u + c with u = (x - from) / 10 000 */
export interface EstZonePoly { kind: 'poly'; upTo: number; from: number; a: number; b: number; c: number }
/** rate * x - sub */
export interface EstZoneLinear { kind: 'linear'; upTo: number; rate: number; sub: number }
export type EstZone = EstZoneZero | EstZonePoly | EstZoneLinear;

export interface TaxParams {
  year: number;
  /** set for years derived from another year's values (provenance 'assumption') */
  carriedFrom?: number;
  est: { grundfreibetrag: number; zones: EstZone[] };
  soli: { rate: number; freigrenzeSingle: number; freigrenzeJoint: number; milderung: number };
  gewst: { messzahl: number; freibetragNatPers: number; faktor35: number; mindestHebesatz: number; hinzurechnung: { satz: number; freibetrag: number } };
  kst: { rate: number };
  kap: { abgeltung: number; sparerPauschbetragSingle: number; sparerPauschbetragJoint: number; teileinkuenfte: number };
  arbeitnehmerPauschbetrag: number;
  iab: { rate: number; max: number; gewinngrenze: number };
  afaDegressiv: { rate: number; faktor: number };
  /** §34a EStG: Thesaurierungssteuersatz des Veranlagungszeitraums und Nachversteuerungssatz (Gesetz) */
  par34a: { rate: number; nachsteuer: number };
  /** Heuristics (not law): provenance is always 'assumption' */
  heuristics: { gfSalaryShare: { value: number; provenance: 'assumption'; label: string; source: string } };
}

export type Activity = 'gewerblich' | 'freiberuflich';
export type ViewHorizon = 'short' | 'medium' | 'long';

export interface Inputs {
  profit: number;
  hebesatz: number;
  assessment: Assessment;
  otherIncome: number;
  deductions: number;
  /** number of founders (1..10): drives which forms are compared; GF salary is per founder */
  founders: number;
  activity: Activity;
  gfSalary: number;
  payoutRatio: number;
  dividendMethod: DividendMethod;
  /** Optimizer inputs */
  plannedInvestment: number;
  investmentAmount: number;
  usefulLife: number;
  /** max. GF-Gehalt je Gründer:in (Angemessenheit); 0 = keine Grenze */
  salaryCap: number;
  /** Optimizer mode for the GF salary: 'faustregel' (default, conservative) or 'none' (unbounded) */
  salaryLimit: 'faustregel' | 'none';
  currentForm: 'auto' | LegalForm;
  /** Planung (mittel-/langfristig) */
  profitGrowth: number;
  discountRate: number;
  investmentYear: number;
  distributeAtEnd: boolean;
  /** Finanzierung & Gewinnverwendung (§9.6) */
  capitalNeed: number;
  /** Anteil Gesellschafterdarlehen am Kapitalbedarf (0..1) */
  loanShare: number;
  /** Anteil Bankdarlehen am Kapitalbedarf (0..1); Rest = Eigenkapital */
  bankShare: number;
  loanInterestRate: number;
  bankInterestRate: number;
  /** Rendite thesaurierter Gewinne p. a. (auf Gesellschaftsebene besteuert) */
  retainedReturn: number;
  /** Rendite bei privater Wiederanlage ausgeschütteter bzw. entnommener Beträge p. a.; nicht gesetzt = wie retainedReturn */
  privateReturn?: number;
  /** Anteil des Gewinns, der für §34a im Betrieb bleibt (Einzelunternehmen/PersG) */
  retention34a: number;
  /** wirksame Zinsen (€/Jahr) aus einem Gesellschafterdarlehen an die GmbH; wird durch die Maßnahme „Anwenden“ gesetzt */
  shareholderLoanInterest: number;
  /** wirksame Bankzinsen (€/Jahr), Betriebsausgabe in allen Rechtsformen */
  bankInterest: number;
}

export const DEFAULT_INPUTS: Inputs = {
  profit: 80000,
  hebesatz: 450,
  assessment: 'single',
  otherIncome: 0,
  deductions: 0,
  founders: 1,
  activity: 'gewerblich',
  gfSalary: 0,
  payoutRatio: 1,
  dividendMethod: 'auto',
  plannedInvestment: 0,
  investmentAmount: 0,
  usefulLife: 5,
  salaryCap: 0,
  salaryLimit: 'faustregel',
  currentForm: 'auto',
  profitGrowth: 0.03,
  discountRate: 0.05,
  investmentYear: 2027,
  distributeAtEnd: true,
  capitalNeed: 0,
  loanShare: 0.5,
  bankShare: 0,
  loanInterestRate: 0.05,
  bankInterestRate: 0.06,
  retainedReturn: 0,
  retention34a: 0.5,
  shareholderLoanInterest: 0,
  bankInterest: 0,
};

export type Provenance = 'user' | 'default' | 'preset' | 'law' | 'assumption' | 'calculated';

/** One value inside a formula, with its origin, so tooltips can render "Messbetrag [Berechnet] × Hebesatz 450 % [Vorlage]". */
export interface Operand { label: string; value: string; provenance: Provenance; lawRef?: string }

/** Optional per-input provenance supplied by the UI (default: 'user'). */
export interface CalcContext { /** injected message function (default German) */ msg?: import('../i18n').Msg; provenance?: Partial<Record<keyof Inputs, Provenance>>; /** skip building explanation steps (fast numeric evaluation) */ lean?: boolean }

export type Fmt = 'eur' | 'pct' | 'int' | 'num';
export type ExprOp = '+' | '−' | '×' | '÷' | 'min' | 'max' | 'floor100' | 'floor1';
export type Expr =
  | { t: 'num'; value: number; label?: string; provenance: Provenance; lawRef?: string; fmt: Fmt }
  | { t: 'op'; op: ExprOp; args: Expr[] }
  | { t: 'fn'; name: string; value: number; args: Expr[] };

export type StepUnit = 'eur' | 'percent' | 'factor';

export type TaxKey = 'gewst' | 'est' | 'soliEst' | 'kst' | 'soliKst' | 'abgeltung' | 'soliAbgeltung';
export type StepKey = TaxKey | 'par35Credit' | 'total' | 'zvE';

export interface Step {
  label: string;
  amount: number;
  unit: StepUnit;
  lawRef: string;
  /** plain-German explanation (one or two sentences) */
  explanation: string;
  /** formula with the actual values plugged in, e.g. "Messbetrag 1.942,50 € × Hebesatz 450 % = 8.741,25 €" */
  formula: string;
  /** set when this step produces a tax shown in the result table */
  key?: StepKey;
  /** Unternehmensebene / Gesellschafterebene / Summe (for the ledger groups) */
  level?: 'company' | 'personal' | 'total';
  /** structured expression; `formula` and `tex` are generated from it */
  expr: Expr;
  /** KaTeX source (aligned: symbolic, substituted, result) */
  tex: string;
  /** optional extra line, e.g. the §32a zone formula */
  detail?: string;
  /** origin of the amount itself */
  provenance: Provenance;
  operands: Operand[];
}

/** Interface segregation: narrow input views per strategy. */
export type CommonInputs = Pick<Inputs, 'profit' | 'hebesatz' | 'assessment' | 'otherIncome' | 'deductions'>;
export type PersGOptions = Pick<Inputs, 'founders' | 'activity'>;
export type GmbHOptions = Pick<Inputs, 'gfSalary' | 'payoutRatio' | 'dividendMethod'>;

export interface Taxes {
  gewst: number;
  /** Einkommensteuer nach Abzug der §35-Ermäßigung */
  est: number;
  soliEst: number;
  kst: number;
  soliKst: number;
  abgeltung: number;
  soliAbgeltung: number;
  par35Credit: number;
}

export interface Result {
  form: LegalForm;
  steps: Step[];
  taxes: Taxes;
  totalTax: number;
  effectiveRate: number;
  /** Cash to owner(s) after all taxes, incl. otherIncome (GmbH: salary + dividend net, excl. retained). */
  netToOwner: number;
  retainedInCompany: number;
  warnings: string[];
  info: string[];
  /** founders covered by this result (1 for Einzelunternehmen) */
  founders: number;
  /** Steuern auf Unternehmensebene (GewSt, KSt, Soli KSt) */
  companyTax: number;
  /** one row per founder: personal-level taxes and cash */
  founderRows: { personalTax: number; net: number }[];
  perFounder: { totalTax: number; netToOwner: number };
  /** GMBH only: total dividend of the group */
  dividend?: number;
  /** One plain-German sentence per tax row (why is it (not) paid in this form). */
  rowNotes: Partial<Record<TaxKey, string>>;
  /** formulas (values plugged in) for the summary rows of the result table */
  formulas: { effectiveRate: string; netToOwner: string; retainedInCompany: string };
  /** GMBH only */
  dividendMethodUsed?: 'abgeltung' | 'teileinkuenfte';
  /** GMBH only: Gesamtbelastung des Gewinns nach Gesellschaftsstufe, ausgeschüttet vs. einbehalten */
  gmbhBurden?: { distributedRate: number | null; retainedRate: number };
}

export const emptyTaxes = (): Taxes => ({
  gewst: 0, est: 0, soliEst: 0, kst: 0, soliKst: 0, abgeltung: 0, soliAbgeltung: 0, par35Credit: 0,
});
