import type { Messages } from './index';
import { ukEngine } from './engine.uk';
import { ukUi } from './ui.uk';

export const uk: Messages = { ...ukEngine, ...ukUi };
