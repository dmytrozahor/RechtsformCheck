import type { CalcContext, Inputs, LegalForm, Step, TaxParams } from '../types';
import type { ParamsSource } from '../params';

export type MeasureType = 'dauerhaft' | 'Stundung';
export type Risk = 'niedrig' | 'mittel' | 'hoch';
export interface HorizonEffect { cumulative: number; npv: number }

export interface MeasureResult {
  id: string;
  title: string;
  type: MeasureType;
  /** € saved in the current year (positive = less tax) */
  effect: number;
  effects: { short: number; medium: HorizonEffect; long: HorizonEffect };
  /** label for pure deferrals: cumulative ≈ 0, NPV > 0 */
  npvLabel?: string;
  legalBasis: string;
  conditions: string[];
  risk: Risk;
  warnings: string[];
  summary: string;
  /** Rechenkette */
  steps: Step[];
  /** input changes applied by "Anwenden" */
  changes?: Partial<Inputs>;
  /** profit deltas per calendar year of the group (for deferrals) */
  deltas?: Record<number, number>;
  /** only salary split: what the unbounded optimum would add (shown in Detail) */
  unboundedHint?: string;
  /** only informational (Finanzierung, §34a …): shown in its own card, never ranked as a Sparhebel */
  informational?: boolean;
  group?: 'financing';
  /** Vermögensvorteil (Barwert) am Ende des Zeitraums des beschriebenen Vorgehens: positiv = vorteilhaft */
  wealth?: { medium: { advantage: number; npv: number }; long: { advantage: number; npv: number } };
  /** key figures for the card (amounts in €, rates as fractions) */
  facts?: Record<string, number>;
  /** form the effect refers to */
  form: LegalForm;
}

export interface MeasureContext {
  params: TaxParams;
  provider: ParamsSource;
  ctx?: CalcContext;
  /** cheapest eligible form at current inputs */
  focus: LegalForm;
}

/** Strategy: one class per measure. */
export interface Measure {
  readonly id: string;
  applies(inputs: Inputs): boolean;
  evaluate(inputs: Inputs, mc: MeasureContext): MeasureResult;
}

export interface HintMeasure { id: string; title: string; legalBasis: string; checklist: string[] }
