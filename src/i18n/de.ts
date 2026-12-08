import { deEngine } from './engine.de';
import { deUi } from './ui.de';

/** Source of truth for all texts (German). en.ts and uk.ts must provide exactly these keys. */
export const de = { ...deEngine, ...deUi } as const;
