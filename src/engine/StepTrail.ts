import { evalExpr, fmtValue, num, operandsOf, texChain, toText } from './expr';
import { formatEur2 } from './format';
import { pc } from './text';
import type { Expr, Operand, Provenance, Step, StepKey, StepUnit } from './types';

export interface StepExtra {
  /** structured expression; formula, tex and operands are generated from it */
  expr?: Expr;
  /** legacy: free-text formula (only used when no expr is given) */
  formula?: string;
  operands?: Operand[];
  unit?: StepUnit;
  key?: StepKey;
  provenance?: Provenance;
  detail?: string;
  tex?: string;
  /** explicit level marker: 'personal' starts the shareholder/owner block, 'total' marks summary rows */
  level?: 'personal' | 'total';
}

export const op = (label: string, value: string, provenance: Provenance, lawRef?: string): Operand => ({ label, value, provenance, lawRef });

const fmtAmount = (amount: number, unit: StepUnit) => (unit === 'eur' ? formatEur2(amount) : unit === 'percent' ? pc(amount) : String(amount));

/** Builder for the explanation trail ("Rechenweg anzeigen" / Rechenkette). */
export class StepTrail {
  private readonly steps: Step[] = [];
  private pending: 'personal' | 'total' | undefined;
  constructor(private readonly lean = false) {}

  /** marks the next added step as 'personal' (start of the owner/shareholder block) or 'total' */
  levelNext(l: 'personal' | 'total'): this { this.pending = l; return this; }

  add(label: string, amount: number, lawRef: string, explanation: string, extra: StepExtra = {}): this {
    const pend = this.pending; this.pending = undefined;
    if (this.lean) return this;
    const unit = extra.unit ?? 'eur';
    const prov = extra.provenance ?? 'calculated';
    const expr = extra.expr ?? num(amount, label, prov, { fmt: unit === 'eur' ? 'eur' : unit === 'percent' ? 'pct' : 'num' });
    const result = fmtAmount(amount, unit);
    const composite = expr.t !== 'num';
    this.steps.push({
      label, amount, unit, lawRef, explanation,
      expr,
      formula: extra.formula ?? (composite ? `${toText(expr)} = ${result}` : `${label} = ${result}`),
      tex: extra.tex ?? texChain(label, expr, result),
      detail: extra.detail,
      key: extra.key,
      level: extra.level ?? pend,
      provenance: prov,
      operands: extra.operands ?? (composite ? operandsOf(expr) : []),
    });
    return this;
  }

  build(): Step[] { return [...this.steps]; }
}

export { evalExpr, fmtValue };
