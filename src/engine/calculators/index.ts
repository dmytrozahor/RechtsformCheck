import { CalculatorRegistry } from './registry';
import { EinzelunternehmenCalculator, FreiberuflerCalculator } from './einzel';
import { PersGCalculator } from './persg';
import { GmbHCalculator } from './gmbh';

export { CalculatorRegistry } from './registry';
export type { LegalFormCalculator } from './types';
export { EinzelunternehmenCalculator, FreiberuflerCalculator } from './einzel';
export { PersGCalculator } from './persg';
export { GmbHCalculator } from './gmbh';

export const defaultRegistry = new CalculatorRegistry()
  .register(new EinzelunternehmenCalculator())
  .register(new FreiberuflerCalculator())
  .register(new PersGCalculator())
  .register(new GmbHCalculator());
