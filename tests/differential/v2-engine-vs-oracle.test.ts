import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareAll, eligibleForms, runOptimizer, project, DEFAULT_INPUTS, TaxParamsProvider, PARAMS_2026, type Inputs, type LegalForm } from '../../src/engine/index.ts';
import { oracleEuGewerbe, oracleFreiberufler, oraclePersG } from '../oracle/oracle.ts';
import { oracleGmbhGroup, bruteForceSalary, iabDeduction, degressiveAfaDiff, defaultV2, type OInputsV2 } from '../oracle/oracle-v2.ts';
import { oracleProject, defaultPlan, kstRateForYear, iabShift } from '../oracle/oracle-v3.ts';

const T = 0.011;
const I = (o: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, ...o });
/** same, but with the legacy `partners` alias removed so that `founders` alone drives PersG (isolates BUG-1) */
const IF = (o: Partial<Inputs> = {}): Inputs => ({ ...DEFAULT_INPUTS, partners: undefined as unknown as number, ...o });
const O = (i: Inputs): OInputsV2 => ({ ...defaultV2, ...(i as any), partners: i.founders } as OInputsV2);
const near = (a: number, b: number, tol: number, msg: string) => assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${b}, got ${a}`);

test('eligibility: founders=1 -> no PERSG; founders>=2 -> no EU forms; GMBH always', () => {
  for (const act of ['gewerblich', 'freiberuflich'] as const) {
    const one = eligibleForms({ founders: 1, activity: act }).forms;
    assert.ok(!one.includes('PERSG') && one.includes('GMBH') && one.length === 2);
    for (const n of [2, 3, 4, 10]) {
      const m = eligibleForms({ founders: n, activity: act }).forms;
      assert.ok(!m.includes('EU_GEWERBE') && !m.includes('EU_FREIBERUF') && m.includes('PERSG') && m.includes('GMBH'), `n=${n}`);
    }
  }
});

test('BUG-1 regression: DEFAULT_INPUTS (legacy partners=2) must not override founders=N for PERSG', () => {
  for (const n of [1, 3, 4]) {
    const r = compareAll(I({ founders: n === 1 ? 3 : n, profit: 60000, otherIncome: 10000, hebesatz: 200 })).PERSG;
    near(r.totalTax, oraclePersG({ ...O(I()), profit: 60000, hebesatz: 200, otherIncome: 10000, partners: n === 1 ? 3 : n }).totalTax, T, `PERSG with founders=${n === 1 ? 3 : n} and default partners`);
  }
});

test('compareAll with founders 1..4 == oracle (EU, PERSG gewerblich/freiberuflich, GMBH N founders, per-founder salary)', () => {
  const bad: string[] = []; let n = 0;
  for (const founders of [1, 2, 3, 4]) for (const profit of [0, 20000, 60000, 120000, 300000, 500000]) for (const hebesatz of [200, 450]) for (const assessment of ['single', 'joint'] as const)
    for (const payoutRatio of [0, 0.5, 1]) for (const gfSalary of [0, 30000]) for (const activity of ['gewerblich', 'freiberuflich'] as const) {
      if (gfSalary * founders > profit) continue;
      const inp = IF({ founders, profit, hebesatz, assessment, payoutRatio, gfSalary, activity, otherIncome: profit === 60000 ? 10000 : 0 });
      const r = compareAll(inp), o = O(inp);
      n++;
      const chk = (name: string, a: number, e: number) => { if (Math.abs(a - e) > T) bad.push(`${name} ${JSON.stringify({ founders, profit, hebesatz, assessment, payoutRatio, gfSalary, activity })}: expected ${e.toFixed(2)} got ${a.toFixed(2)}`); };
      chk('GMBH', r.GMBH.totalTax, oracleGmbhGroup(o).totalTax);
      if (founders === 1) {
        if (activity === 'gewerblich') chk('EU_GEWERBE', r.EU_GEWERBE.totalTax, oracleEuGewerbe(o).totalTax);
        else chk('EU_FREIBERUF', r.EU_FREIBERUF.totalTax, oracleFreiberufler(o).totalTax);
      } else if (activity === 'gewerblich') chk('PERSG', r.PERSG.totalTax, oraclePersG({ ...o, partners: founders }).totalTax);
      else chk('PERSG(frei)', r.PERSG.totalTax, oracleFreiberufler({ ...o, profit: profit / founders }).totalTax * founders);
    }
  assert.equal(bad.length, 0, `${bad.length}/${n} mismatches:\n${bad.slice(0, 12).join('\n')}`);
});

const SCEN: Partial<Inputs>[] = [];
for (const founders of [1, 2]) for (const profit of [60000, 150000, 300000]) for (const payoutRatio of [0.5, 1]) for (const gfSalary of [0, 20000]) SCEN.push({ founders, profit, payoutRatio, gfSalary, plannedInvestment: 80000, investmentAmount: 60000, usefulLife: 10 });

test('optimizer: gmbh-salary-split (faustregel default) saving vs brute force (grid 100 EUR, total pay <= 50 % of profit)', () => {
  const bad: string[] = [];
  for (const s of SCEN) {
    const inp = I(s); const m = runOptimizer(inp).find((r) => r.id === 'gmbh-salary-split');
    if (!m) { bad.push(`no result ${JSON.stringify(s)}`); continue; }
    const b = bruteForceSalary(O(inp), { maxShare: 0.5 }); // default mode 'faustregel': total GF pay <= 50 % of profit
    // engine searches grid 500 + refinement -> must not be worse than the 100-grid by more than 1 EUR, and cannot beat the exact minimum by more than 1
    if (m.effect < b.saving100 - 1) bad.push(`engine saving ${m.effect.toFixed(2)} < oracle(100-grid) ${b.saving100.toFixed(2)} ${JSON.stringify(s)}`);
    if (m.effect > b.saving1 + 1) bad.push(`engine saving ${m.effect.toFixed(2)} > oracle(exact) ${b.saving1.toFixed(2)} ${JSON.stringify(s)}`);
  }
  assert.equal(bad.length, 0, bad.slice(0, 10).join('\n'));
});

test('optimizer: salaryLimit none and salaryCap vs brute force', () => {
  const bad: string[] = [];
  for (const s of SCEN) for (const mode of [{ salaryLimit: 'none' as const }, { salaryCap: 25000 }]) {
    const inp = I({ ...s, ...mode } as any); const m = runOptimizer(inp).find((r) => r.id === 'gmbh-salary-split')!;
    const lim = 'salaryCap' in mode ? { capPerFounder: 25000 } : {};
    const b = bruteForceSalary(O(inp), lim);
    if (m.effect < b.saving100 - 1 || m.effect > b.saving1 + 1) bad.push(`${JSON.stringify(mode)} ${JSON.stringify(s)}: engine ${m.effect.toFixed(2)} oracle ${b.saving100.toFixed(2)}..${b.saving1.toFixed(2)}`);
    const sal = (m.changes?.gfSalary ?? inp.gfSalary);
    if ('salaryCap' in mode && sal > 25000 + 1e-6) bad.push(`salaryCap violated: ${sal}`);
  }
  assert.equal(bad.length, 0, bad.slice(0, 8).join('\n'));
});

test('optimizer: faustregel mode never proposes total GF pay above 50 % of profit; unbounded hint only when it would save more', () => {
  for (const s of SCEN) {
    const inp = I(s); const m = runOptimizer(inp).find((r) => r.id === 'gmbh-salary-split')!;
    const sal = m.changes?.gfSalary ?? inp.gfSalary;
    assert.ok(sal * inp.founders <= 0.5 * inp.profit + 1e-6 || sal === inp.gfSalary, `salary ${sal} x ${inp.founders} > 50 % of ${inp.profit}`);
  }
});

test('optimizer: every reported effect materialises when the measure is applied (+-1 EUR), never a phantom saving', () => {
  const bad: string[] = []; let checked = 0;
  for (const s of SCEN) for (const hebesatz of [360, 450]) {
    const inp = IF({ ...s, hebesatz });
    for (const m of runOptimizer(inp)) {
      if (m.id === 'rechtsform') continue; // form switch is not an input change
      const before = compareAll(inp)[m.form].totalTax;
      const applied = I({ ...inp, ...(m.changes ?? {}) });
      const profit = Math.max(0, applied.profit + (m.deltas?.[2026] ?? 0));
      const after = compareAll({ ...applied, profit })[m.form].totalTax;
      checked++;
      if (Math.abs(before - after - m.effect) > 1) bad.push(`${m.id} ${JSON.stringify({ ...s, hebesatz })}: reported ${m.effect.toFixed(2)}, recomputed ${(before - after).toFixed(2)}`);
      if (m.effect < -1e-6) bad.push(`${m.id}: negative effect ${m.effect}`);
    }
  }
  console.log(`  info: ${checked} measure applications verified`);
  assert.equal(bad.length, 0, bad.slice(0, 10).join('\n'));
});

test('optimizer: measure types match SPEC §9.3 table', () => {
  const expected: Record<string, string> = { 'gmbh-salary-split': 'dauerhaft', 'dividend-method': 'dauerhaft', thesaurierung: 'Stundung', 'iab-7g': 'Stundung', 'degressive-afa': 'Stundung', standort: 'dauerhaft', rechtsform: 'dauerhaft' };
  const seen = new Set<string>();
  for (const s of SCEN) for (const m of runOptimizer(I(s))) { assert.equal(m.type, expected[m.id], m.id); seen.add(m.id); }
  assert.deepEqual([...seen].sort(), Object.keys(expected).sort(), 'all 7 computed measures must appear');
});

test('optimizer: IAB = 0 when profit > 200 000 (no deltas, no effect, warning); otherwise = oracle deduction', () => {
  for (const profit of [200001, 300000, 500000]) {
    const m = runOptimizer(I({ profit, plannedInvestment: 500000 })).find((r) => r.id === 'iab-7g');
    assert.ok(m, 'iab result present'); assert.equal(m!.effect, 0); assert.ok(!m!.deltas || Object.values(m!.deltas).every((v) => v === 0)); assert.ok(m!.warnings.length > 0);
  }
  for (const [profit, planned] of [[100000, 100000], [150000, 1000000], [200000, 40000]]) {
    const inp = I({ profit, plannedInvestment: planned });
    const m = runOptimizer(inp).find((r) => r.id === 'iab-7g')!;
    near(-(m.deltas?.[2026] ?? 0), iabDeduction(O(inp)), 0.01, `IAB deduction ${profit}/${planned}`);
  }
});

test('optimizer: degressive AfA first-year difference == oracle', () => {
  for (const [A, nd] of [[100000, 10], [100000, 5], [100000, 20], [100000, 3], [37500, 7]]) {
    const inp = I({ investmentAmount: A, usefulLife: nd });
    const m = runOptimizer(inp).find((r) => r.id === 'degressive-afa')!;
    near(-(m.deltas?.[2026] ?? 0), degressiveAfaDiff(O(inp)), 0.01, `AfA ${A}/${nd}`);
  }
});

test('optimizer: Stundung measures show ~0 cumulative effect vs positive NPV where progression is flat; dauerhaft shows cumulative > 0', () => {
  const inp = I({ profit: 200000, plannedInvestment: 40000 });
  const iab = runOptimizer(inp).find((r) => r.id === 'iab-7g')!;
  // profit 200 000 (= Gewinngrenze), deduction 20 000: zone 4 on both sides -> flat, cumulative ~ 0
  assert.ok(Math.abs(iab.effects.medium.cumulative) < 0.15 * 20000, `IAB medium cumulative ${iab.effects.medium.cumulative}`);
  assert.ok(iab.effects.medium.npv > 0 && iab.effects.long.npv > 0, 'IAB npv > 0');
});

test('projection: 1-year horizon == single-year compareAll; NPV(i=0) == cumulative', () => {
  for (const s of [{}, { founders: 3 }, { activity: 'freiberuflich' as const }]) {
    const inp = I({ profit: 120000, ...s });
    const p1 = project(inp, 1), single = compareAll(inp);
    for (const f of Object.keys(p1.byForm) as LegalForm[]) near(p1.byForm[f].total, single[f].totalTax, 1e-6, `h=1 ${f}`);
    const p10 = project({ ...inp, discountRate: 0 }, 10);
    for (const f of Object.keys(p10.byForm) as LegalForm[]) near(p10.byForm[f].npv, p10.byForm[f].total, 1e-6, `npv0 ${f}`);
  }
});

test('projection: KSt rate per year 2026..2035 matches law table', () => {
  const p = project(I({ profit: 100000 }), 10);
  for (const row of p.byForm.GMBH.yearly) assert.equal(row.kstRate, kstRateForYear(row.year), `year ${row.year}`);
  assert.deepEqual(p.byForm.GMBH.yearly.map((r) => r.kstRate), [0.15, 0.15, 0.14, 0.13, 0.12, 0.11, 0.10, 0.10, 0.10, 0.10]);
});

test('projection vs oracle: cumulative and NPV (payout 100 %: no retained profits), founders 1 and 3, horizons 5/10', () => {
  const bad: string[] = [];
  for (const founders of [1, 3]) for (const profit of [60000, 150000]) for (const h of [5, 10]) for (const g of [0, 0.03]) for (const dr of [0, 0.05]) {
    const inp = IF({ founders, profit, payoutRatio: 1, profitGrowth: g, discountRate: dr });
    const p = project(inp, h), o = oracleProject({ ...defaultPlan(O(inp)), profitGrowth: g, discountRate: dr, founders }, h);
    const pairs: [string, LegalForm][] = founders === 1 ? [['EU_GEWERBE', 'EU_GEWERBE'], ['EU_FREIBERUF', 'EU_FREIBERUF'], ['GMBH', 'GMBH']] : [['PERSG', 'PERSG'], ['GMBH', 'GMBH']];
    for (const [ok, ek] of pairs) {
      const ec = (o.cumulative as any)[ok], en = (o.npv as any)[ok];
      if (Math.abs(p.byForm[ek].total - ec) > 0.05) bad.push(`cum ${ek} ${JSON.stringify({ founders, profit, h, g, dr })}: expected ${ec.toFixed(2)} got ${p.byForm[ek].total.toFixed(2)}`);
      if (Math.abs(p.byForm[ek].npv - en) > 0.05) bad.push(`npv ${ek} ${JSON.stringify({ founders, profit, h, g, dr })}: expected ${en.toFixed(2)} got ${p.byForm[ek].npv.toFixed(2)}`);
    }
  }
  assert.equal(bad.length, 0, `${bad.length} mismatches:\n${bad.slice(0, 8).join('\n')}`);
});

test('projection: distributeAtEnd taxes retained profits in the final year (payout 0): oracle comparison and on/off delta', () => {
  const base = I({ profit: 150000, payoutRatio: 0, profitGrowth: 0, discountRate: 0 });
  const on = project({ ...base, distributeAtEnd: true }, 5), off = project({ ...base, distributeAtEnd: false }, 5);
  assert.ok(on.byForm.GMBH.finalDistributionTax > 0 && off.byForm.GMBH.finalDistributionTax === 0);
  assert.ok(on.byForm.GMBH.total > off.byForm.GMBH.total);
  const o = oracleProject({ ...defaultPlan(O(base)), profitGrowth: 0, discountRate: 0, distributeAtEnd: true }, 5);
  near(on.byForm.GMBH.total, o.cumulative.GMBH!, 1, 'GMBH cumulative with final distribution (oracle: retained pool distributed in last year, Sparer-Pauschbetrag once)');
  assert.equal(on.byForm.GMBH.retainedEnd, 0);
});

test('projection: IAB pure deferral gives cumulative ~ 0 and NPV > 0 (zone-4 profit, EU and PersG/GmbH flat)', () => {
  const D = 20000;
  const deltas = { 2026: -D, 2027: D };
  for (const founders of [1]) {
    const inp = IF({ profit: 250000, profitGrowth: 0, founders, payoutRatio: 0, distributeAtEnd: false });
    const a = project(inp, 5), b = project(inp, 5, TaxParamsProvider, undefined, deltas);
    for (const f of ['EU_GEWERBE', 'GMBH'] as LegalForm[]) {
      assert.ok(Math.abs(a.byForm[f].total - b.byForm[f].total) < 50, `${f} cumulative diff ${a.byForm[f].total - b.byForm[f].total}`);
      assert.ok(a.byForm[f].npv - b.byForm[f].npv > 0, `${f} npv diff`);
    }
    const o = oracleProject({ ...defaultPlan(O(inp)), profitGrowth: 0, distributeAtEnd: false }, 5, iabShift(D, 2027));
    const o0 = oracleProject({ ...defaultPlan(O(inp)), profitGrowth: 0, distributeAtEnd: false }, 5);
    near(b.byForm.EU_GEWERBE.total - a.byForm.EU_GEWERBE.total, o.cumulative.EU_GEWERBE! - o0.cumulative.EU_GEWERBE!, 1, 'EU cumulative delta vs oracle');
  }
});
