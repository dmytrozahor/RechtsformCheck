import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareAll, DEFAULT_INPUTS, runOptimizer, type Inputs, type Expr, type Step } from '../../src/engine/index.ts';
import { estGrund, estSplitting } from '../oracle/oracle.ts';

/** Own evaluator (independent of src/engine/expr.ts). fn nodes: recomputed by the oracle when known, else trusted value. */
function ev(e: Expr, issues: string[], ctx: string): number {
  if (e.t === 'num') return e.value;
  if (e.t === 'fn') {
    const a = e.args.map((x) => ev(x, issues, ctx));
    if (/32a/i.test(e.name) && a.length >= 1) {
      const ok = [estGrund(a[0]), estSplitting(a[0]), 2 * estGrund(Math.floor(a[0] / 2))].some((v) => Math.abs(v - e.value) <= 1);
      if (!ok) issues.push(`${ctx}: fn ${e.name}(${a[0]}) = ${e.value}, oracle ${estGrund(a[0])}/${estSplitting(a[0])}`);
    }
    return e.value;
  }
  const a = e.args.map((x) => ev(x, issues, ctx));
  switch (e.op) {
    case '+': return a.reduce((x, y) => x + y, 0);
    case '−': return a.slice(1).reduce((x, y) => x - y, a[0]);
    case '×': return a.reduce((x, y) => x * y, 1);
    case '÷': return a.slice(1).reduce((x, y) => x / y, a[0]);
    case 'min': return Math.min(...a);
    case 'max': return Math.max(...a);
    case 'floor100': return Math.floor(a[0] / 100) * 100;
    case 'floor1': return Math.floor(a[0]);
  }
}
function leaves(e: Expr, out: Extract<Expr, { t: 'num' }>[] = []) { if (e.t === 'num') out.push(e); else e.args.forEach((x) => leaves(x, out)); return out; }
const de2 = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const de0 = (v: number) => v.toLocaleString('de-DE', { maximumFractionDigits: 0 });

function steps(): { ctx: string; s: Step }[] {
  const out: { ctx: string; s: Step }[] = [];
  for (const founders of [1, 3]) for (const profit of [0, 40000, 150000, 400000]) for (const assessment of ['single', 'joint'] as const) for (const activity of ['gewerblich', 'freiberuflich'] as const) for (const payoutRatio of [0, 0.6]) {
    const inp: Inputs = { ...DEFAULT_INPUTS, founders, profit, assessment, activity, payoutRatio, gfSalary: profit > 100000 ? 30000 : 0, otherIncome: 5000 };
    const r = compareAll(inp);
    for (const f of Object.keys(r)) r[f as keyof typeof r].steps.forEach((s) => out.push({ ctx: `${f} ${JSON.stringify({ founders, profit, assessment, activity, payoutRatio })} "${s.label}"`, s }));
    for (const m of runOptimizer({ ...inp, plannedInvestment: 50000, investmentAmount: 40000, usefulLife: 8 })) m.steps.forEach((s) => out.push({ ctx: `measure ${m.id} "${s.label}"`, s }));
  }
  return out;
}

test('every Step has expr; evaluating expr reproduces step.amount (+-0.01) for eur steps', () => {
  const bad = new Set<string>(); let n = 0;
  for (const { ctx, s } of steps()) {
    if (!s.expr) { bad.add(`${ctx}: no expr`); continue; }
    const issues: string[] = [];
    const v = ev(s.expr, issues, ctx);
    issues.forEach((x) => bad.add(x));
    n++;
    if (s.unit === 'eur' && Math.abs(v - s.amount) > 0.011) bad.add(`${ctx}: expr=${v} amount=${s.amount}`);
    if (s.unit === 'percent' && Math.abs(v - s.amount) > 1e-6 && Math.abs(v / 100 - s.amount) > 1e-6 && Math.abs(v - s.amount * 100) > 1e-6) bad.add(`${ctx}: expr=${v} amount(percent)=${s.amount}`);
  }
  console.log(`  info: ${n} step expressions evaluated`);
  assert.equal(bad.size, 0, `${bad.size} problems:\n${[...bad].slice(0, 12).join('\n')}`);
});

test('formula string is derived from expr: every eur/int leaf value appears (de-DE) in the formula; labels appear; tex present', () => {
  const bad = new Set<string>();
  for (const { ctx, s } of steps()) {
    if (!s.expr) continue;
    for (const l of leaves(s.expr)) {
      const txt = l.fmt === 'eur' ? de2(l.value) : l.fmt === 'int' ? de0(l.value) : null;
      if (txt && !s.formula.includes(txt) && !s.formula.includes(de0(l.value))) bad.add(`${ctx}: leaf ${l.label ?? ''} ${txt} not in formula "${s.formula}"`);
      if (l.label && !s.formula.includes(l.label)) bad.add(`${ctx}: label "${l.label}" not in formula "${s.formula}"`);
    }
    if (typeof s.tex !== 'string' || !s.tex.trim()) bad.add(`${ctx}: empty tex`);
  }
  assert.equal(bad.size, 0, `${bad.size} problems:\n${[...bad].slice(0, 12).join('\n')}`);
});
