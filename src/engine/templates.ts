import { deMsg } from '../i18n';
import type { Msg } from '../i18n';
import type { Inputs } from './types';

export interface Template { id: string; label: string; description: string; patch: Partial<Inputs> }

/** Branchen-Vorlagen: one click fills sensible inputs (provenance "Vorlage"). */
export const templatesFor = (tr: Msg): Template[] => [
  { id: 'freelancer', label: tr('tpl.solo_freelancer_it'), description: tr('tpl.freiberuflich_eine_person_70_000'),
    patch: { activity: 'freiberuflich', founders: 1, profit: 70000, gfSalary: 0, payoutRatio: 1, plannedInvestment: 0, investmentAmount: 0 } },
  { id: 'handwerk', label: tr('tpl.handwerksbetrieb'), description: tr('tpl.gewerblich_120_000_gewinn_60'),
    patch: { activity: 'gewerblich', founders: 1, profit: 120000, plannedInvestment: 60000, investmentAmount: 60000, usefulLife: 8, payoutRatio: 1 } },
  { id: 'shop', label: tr('tpl.online_shop'), description: tr('tpl.gewerblich_90_000_gewinn'),
    patch: { activity: 'gewerblich', founders: 1, profit: 90000, plannedInvestment: 0, investmentAmount: 0, payoutRatio: 1 } },
  { id: 'startup2', label: tr('tpl.startup_mit_2_gruender_innen'), description: tr('tpl.gewerblich_2_gruender_innen_160'),
    patch: { activity: 'gewerblich', founders: 2, profit: 160000, gfSalary: 30000, payoutRatio: 0, plannedInvestment: 0, investmentAmount: 0 } },
];
export const TEMPLATES = templatesFor(deMsg);
