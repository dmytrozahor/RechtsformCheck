import type { Measure } from './types';

export class MeasureRegistry {
  private readonly items: Measure[] = [];
  register(m: Measure): this { this.items.push(m); return this; }
  all(): Measure[] { return [...this.items]; }
}
