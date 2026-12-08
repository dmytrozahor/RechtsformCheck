import type { Messages } from './index';
import { enEngine } from './engine.en';
import { enUi } from './ui.en';

export const en: Messages = { ...enEngine, ...enUi };
