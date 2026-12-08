import type { Inputs } from './types';

export interface Template { id: string; label: string; description: string; patch: Partial<Inputs> }

/** Branchen-Vorlagen: one click fills sensible inputs (provenance "Vorlage"). */
export const TEMPLATES: Template[] = [
  { id: 'freelancer', label: 'Solo-Freelancer (IT)', description: 'Freiberuflich, eine Person, 70.000 € Gewinn',
    patch: { activity: 'freiberuflich', founders: 1, profit: 70000, gfSalary: 0, payoutRatio: 1, plannedInvestment: 0, investmentAmount: 0 } },
  { id: 'handwerk', label: 'Handwerksbetrieb', description: 'Gewerblich, 120.000 € Gewinn, 60.000 € Investition geplant',
    patch: { activity: 'gewerblich', founders: 1, profit: 120000, plannedInvestment: 60000, investmentAmount: 60000, usefulLife: 8, payoutRatio: 1 } },
  { id: 'shop', label: 'Online-Shop', description: 'Gewerblich, 90.000 € Gewinn',
    patch: { activity: 'gewerblich', founders: 1, profit: 90000, plannedInvestment: 0, investmentAmount: 0, payoutRatio: 1 } },
  { id: 'startup2', label: 'Startup mit 2 Gründer:innen', description: 'Gewerblich, 2 Gründer:innen, 160.000 € Gewinn, Gewinne bleiben im Unternehmen',
    patch: { activity: 'gewerblich', founders: 2, profit: 160000, gfSalary: 30000, payoutRatio: 0, plannedInvestment: 0, investmentAmount: 0 } },
];
