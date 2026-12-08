import type { LegalForm } from '../types';
import type { LegalFormCalculator } from './types';

/** Open/closed: register a new strategy, nothing else changes. */
export class CalculatorRegistry {
  private readonly items = new Map<LegalForm, LegalFormCalculator>();

  register(c: LegalFormCalculator): this { this.items.set(c.id, c); return this; }
  get(id: LegalForm): LegalFormCalculator | undefined { return this.items.get(id); }
  all(): LegalFormCalculator[] { return [...this.items.values()]; }
  ids(): LegalForm[] { return [...this.items.keys()]; }
}
