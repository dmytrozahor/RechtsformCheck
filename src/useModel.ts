import { useMemo } from 'react';
import {
  analyze, answerSentence, breakEven, overlay, project, runOptimizer, runFinancing, HORIZON_YEARS,
} from './engine';
import type { AppliedMeasure, CalcContext, Inputs, LegalForm, MeasureResult, ViewHorizon } from './engine';
import type { Msg } from './i18n';
import type { Touched } from './state/inputsReducer';

/** The only bridge between UI and engine (memoized, pure). */
export function useModel(inputs: Inputs, touched: Touched, applied: AppliedMeasure[], horizon: ViewHorizon, needOptimizer: boolean, t: Msg) {
  const ctx: CalcContext = useMemo(() => ({
    msg: t,
    provenance: Object.fromEntries(Object.keys(inputs).map((k) => [k, touched[k] ?? 'default'])) as CalcContext['provenance'],
  }), [inputs, touched, t]);
  const base = useMemo(() => overlay(inputs, applied), [inputs, applied]);
  const eff = useMemo<Inputs>(() => ({ ...base.inputs, profit: Math.max(0, base.inputs.profit + (base.deltas[2026] ?? 0)) }), [base]);
  const comparison = useMemo(() => analyze(eff, undefined, ctx), [eff, ctx]);
  const against: LegalForm = comparison.eligible.find((f) => f !== 'GMBH') ?? 'EU_GEWERBE';
  const be = useMemo(() => breakEven(eff, [20000, 500000], 10000, undefined, against, true), [eff, against]);
  const answer = useMemo(() => answerSentence(eff, comparison, undefined, t), [eff, comparison, t]);
  const leanCtx = useMemo(() => ({ ...ctx, lean: true }), [ctx]);
  const projection = useMemo(
    () => (horizon === 'short' ? null : project(base.inputs, HORIZON_YEARS[horizon], undefined, leanCtx, base.deltas)),
    [base, horizon, leanCtx],
  );
  const measures: MeasureResult[] = useMemo(() => (needOptimizer ? runOptimizer(inputs, undefined, ctx) : []), [inputs, ctx, needOptimizer]);
  const financing: MeasureResult[] = useMemo(() => (needOptimizer ? runFinancing(inputs, undefined, ctx) : []), [inputs, ctx, needOptimizer]);
  /** Sparhebel candidates: core measures plus the Gesellschafterdarlehen (the only rankable §9.6 measure) */
  const rankable = useMemo(() => [...measures, ...financing.filter((m) => !m.informational)], [measures, financing]);
  return { ctx, base, eff, comparison, be, against, answer, projection, measures, financing, rankable };
}

/** Sort key of a measure in the chosen horizon (€). */
export function measureValue(m: MeasureResult, h: ViewHorizon): number {
  return h === 'short' ? m.effect : h === 'medium' ? m.effects.medium.npv : m.effects.long.npv;
}
