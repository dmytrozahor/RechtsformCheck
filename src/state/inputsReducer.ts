import { DEFAULT_INPUTS, TEMPLATES } from '../engine';
import type { AppliedMeasure, Inputs, Provenance, ViewHorizon } from '../engine';

export type Touched = Record<string, 'user' | 'preset'>;
export type Depth = 'einfach' | 'detail' | 'lern';

export interface UiState {
  inputs: Inputs;
  touched: Touched;
  applied: AppliedMeasure[];
  depth: Depth;
  horizon: ViewHorizon;
  showTex: boolean;
  adviser: boolean;
}
export type UiAction =
  | { type: 'set'; patch: Partial<Inputs>; source: 'user' | 'preset' }
  | { type: 'template'; id: string }
  | { type: 'apply'; measure: AppliedMeasure }
  | { type: 'unapply'; id: string }
  | { type: 'resetMeasures' }
  | { type: 'depth'; depth: Depth }
  | { type: 'horizon'; horizon: ViewHorizon }
  | { type: 'tex'; on: boolean }
  | { type: 'adviser'; on: boolean }
  | { type: 'load'; inputs: Inputs };

export const initialInputs: Inputs = { ...DEFAULT_INPUTS };
export const initialState: UiState = { inputs: initialInputs, touched: {}, applied: [], depth: 'einfach', horizon: 'short', showTex: false, adviser: false };

export function uiReducer(s: UiState, a: UiAction): UiState {
  switch (a.type) {
    case 'set': {
      const touched = { ...s.touched };
      for (const k of Object.keys(a.patch)) touched[k] = a.source;
      // user edits invalidate applied measures that touched the same inputs (they would otherwise silently override)
      const applied = s.applied.filter((m) => !Object.keys(m.changes ?? {}).some((k) => k in a.patch));
      return { ...s, inputs: { ...s.inputs, ...a.patch }, touched, applied };
    }
    case 'template': {
      const t = TEMPLATES.find((x) => x.id === a.id);
      if (!t) return s;
      const touched = { ...s.touched };
      for (const k of Object.keys(t.patch)) touched[k] = 'preset';
      return { ...s, inputs: { ...s.inputs, ...t.patch }, touched, applied: [] };
    }
    case 'apply': return { ...s, applied: [...s.applied.filter((m) => m.id !== a.measure.id), a.measure] };
    case 'unapply': return { ...s, applied: s.applied.filter((m) => m.id !== a.id) };
    case 'resetMeasures': return { ...s, applied: [] };
    case 'depth': return { ...s, depth: a.depth, showTex: a.depth === 'lern' ? s.showTex : false };
    case 'horizon': return { ...s, horizon: a.horizon };
    case 'tex': return { ...s, showTex: a.on };
    case 'adviser': return { ...s, adviser: a.on };
    case 'load': return { ...s, inputs: { ...a.inputs }, applied: [], touched: Object.fromEntries(Object.keys(a.inputs).map((k) => [k, 'user' as const])) };
  }
}

export const provenanceOf = (s: Pick<UiState, 'touched'>, k: string): Provenance => s.touched[k] ?? 'default';
