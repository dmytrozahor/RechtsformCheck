import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oracleCompareAll } from '../oracle/oracle.ts';
import { defaultV2, oracleFounders, type OInputsV2 } from '../oracle/oracle-v2.ts';
import { oracleProject, kstRateForYear, defaultPlan, iabShift, gmbhYear, type PlanInputs } from '../oracle/oracle-v3.ts';

const P = (o: Partial<PlanInputs> = {}): PlanInputs => ({ ...defaultPlan({ ...defaultV2 }), ...o });

test('1-year horizon == single-year oracle (all forms, founders 1 and 3)', () => {
  for (const n of [1, 3]) for (const profit of [30000, 80000, 250000]) for (const pay of [0, 1]) {
    const p = P({ founders: n, profit, payoutRatio: pay, distributeAtEnd: false });
    const pr = oracleProject(p, 1);
    const single = oracleFounders(p);
    for (const [k, v] of Object.entries(single)) if (k !== 'PERSG_FREI') assert.ok(Math.abs((pr.years[0].tax as any)[k] - v!.totalTax) < 1e-6, `${k} ${n}/${profit}`);
  }
});

test('NPV at discountRate 0 equals cumulative sum', () => {
  for (const h of [5, 10]) {
    const pr = oracleProject(P({ discountRate: 0 }), h);
    for (const k of Object.keys(pr.cumulative)) assert.ok(Math.abs((pr.npv as any)[k] - (pr.cumulative as any)[k]) < 1e-6);
  }
});

test('NPV < cumulative for i > 0 (taxes are positive)', () => {
  const pr = oracleProject(P({ discountRate: 0.05 }), 10);
  for (const k of Object.keys(pr.cumulative)) assert.ok((pr.npv as any)[k] < (pr.cumulative as any)[k]);
});

test('KSt per year: 2026/27 15 %, 2028 14, 2029 13, 2030 12, 2031 11, 2032+ 10', () => {
  const exp: Record<number, number> = { 2026: .15, 2027: .15, 2028: .14, 2029: .13, 2030: .12, 2031: .11, 2032: .10, 2035: .10 };
  for (const [y, r] of Object.entries(exp)) assert.equal(kstRateForYear(Number(y)), r);
});

test('GmbH single-year tax decreases with the KSt cut (same profit)', () => {
  const i: OInputsV2 = { ...defaultV2, profit: 150000 };
  let prev = Infinity;
  for (const y of [2026, 2028, 2029, 2030, 2031, 2032]) { const t = gmbhYear(i, kstRateForYear(y)).tax; assert.ok(t <= prev + 1e-9); prev = t; }
});

test('distributeAtEnd: with payout 0 retained profits are taxed in the last year only; without, never', () => {
  const on = oracleProject(P({ payoutRatio: 0, distributeAtEnd: true, profitGrowth: 0 }), 5);
  const off = oracleProject(P({ payoutRatio: 0, distributeAtEnd: false, profitGrowth: 0 }), 5);
  for (let t = 0; t < 4; t++) assert.ok(Math.abs(on.years[t].tax.GMBH! - off.years[t].tax.GMBH!) < 1e-9);
  assert.ok(on.years[4].tax.GMBH! > off.years[4].tax.GMBH!);
  assert.ok(on.cumulative.GMBH! > off.cumulative.GMBH!);
});

test('IAB pure deferral (flat-rate GmbH, payout 0): cumulative diff ~ 0, NPV diff > 0 at i > 0', () => {
  const base = P({ profit: 150000, payoutRatio: 0, distributeAtEnd: false, profitGrowth: 0 });
  const D = 30000;
  const a = oracleProject(base, 5), b = oracleProject(base, 5, iabShift(D, 2027));
  const dCum = a.cumulative.GMBH! - b.cumulative.GMBH!, dNpv = a.npv.GMBH! - b.npv.GMBH!;
  assert.ok(Math.abs(dCum) < 50, `cumulative diff ${dCum}`);
  assert.ok(dNpv > 0, `npv diff ${dNpv}`);
  const z = oracleProject({ ...base, discountRate: 0 }, 5), zb = oracleProject({ ...base, discountRate: 0 }, 5, iabShift(D, 2027));
  assert.ok(Math.abs(z.npv.GMBH! - zb.npv.GMBH!) < 50);
});

test('IAB pure deferral for EU in zone 4 (flat marginal rate): cumulative ~ 0 (+-50), NPV benefit > 0', () => {
  // profit 250 000 +- 20 000 stays in zone 4 and Soli is on the flat 5.5 % branch (ESt after credit > 37 840)
  const base = P({ profit: 250000, profitGrowth: 0 });
  const a = oracleProject(base, 5), b = oracleProject(base, 5, iabShift(20000, 2027));
  for (const k of ['EU_GEWERBE', 'EU_FREIBERUF'] as const) {
    assert.ok(Math.abs((a.cumulative as any)[k] - (b.cumulative as any)[k]) < 50, k);
    assert.ok((a.npv as any)[k] - (b.npv as any)[k] > 0, k);
  }
});

test('single-year compare for founders=1 still consistent with v0.1 oracle', () => {
  const r = oracleCompareAll({ ...defaultV2 });
  assert.ok(Math.abs(oracleFounders({ ...defaultV2 }).EU_GEWERBE!.totalTax - r.EU_GEWERBE.totalTax) < 1e-9);
});
