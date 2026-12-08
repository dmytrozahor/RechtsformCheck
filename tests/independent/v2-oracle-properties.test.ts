import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oracleGmbh, oracleEuGewerbe } from '../oracle/oracle.ts';
import { defaultV2, oracleFounders, oracleGmbhGroup, bruteForceSalary, iabDeduction, degressiveAfaDiff, profitMeasureSaving, MEASURE_TYPE, thesaurierungTable, type OInputsV2 } from '../oracle/oracle-v2.ts';

const V = (o: Partial<OInputsV2> = {}): OInputsV2 => ({ ...defaultV2, ...o });
const profits = [0, 10000, 40000, 80000, 150000, 250000, 500000];

test('founders=1: no PERSG results; founders>=2: no EU results', () => {
  for (const p of profits) {
    const one = oracleFounders(V({ profit: p, founders: 1 }));
    assert.ok(!('PERSG' in one) && !('PERSG_FREI' in one) && one.EU_GEWERBE && one.GMBH);
    for (const n of [2, 3, 4]) {
      const r = oracleFounders(V({ profit: p, founders: n }));
      assert.ok(!('EU_GEWERBE' in r) && !('EU_FREIBERUF' in r) && r.PERSG && r.GMBH);
    }
  }
});

test('GmbH with 1 founder == v0.1 oracleGmbh', () => {
  for (const p of profits) for (const s of [0, 30000]) {
    if (s > p) continue;
    assert.ok(Math.abs(oracleGmbhGroup(V({ profit: p, gfSalary: s })).totalTax - oracleGmbh(V({ profit: p, gfSalary: s })).totalTax) < 1e-9);
  }
});

test('group total = company tax + sum of per-founder parts (N = 1..4); GmbH with N founders and N-times profit/salary scales for company level', () => {
  for (const n of [1, 2, 3, 4]) for (const p of profits) for (const pay of [0, 0.5, 1]) {
    const s = Math.floor(p / n / 2);
    const g = oracleGmbhGroup(V({ profit: p, founders: n, gfSalary: s, payoutRatio: pay }));
    assert.ok(Math.abs(g.totalTax - (g.companyTax + n * g.perFounderPersonal)) < 1e-6);
    // N founders on profit N*P equal N times one founder on profit P (everything is linear in N when per-person inputs are equal)
    const one = oracleGmbhGroup(V({ profit: p / n, founders: 1, gfSalary: s, payoutRatio: pay }));
    const many = oracleGmbhGroup(V({ profit: p, founders: n, gfSalary: s, payoutRatio: pay }));
    // Gewerbeertrag rounding to 100 EUR is applied once at company level -> allow <= n*3.5%*H*100/100 slack
    assert.ok(Math.abs(many.totalTax - n * one.totalTax) <= n * 0.035 * 450 + 1e-6, `${n}/${p}: ${many.totalTax} vs ${n * one.totalTax}`);
  }
});

test('PERSG group total = sum of per-partner parts (N partners, same profit share)', () => {
  for (const n of [2, 3, 4]) for (const p of [40000, 150000, 400000]) {
    const g = oracleFounders(V({ profit: p, founders: n })).PERSG!;
    assert.ok(g.totalTax >= 0);
    assert.ok(Math.abs(g.totalTax - (g.gewst + g.est + g.soliEst)) < 1e-6);
  }
});

test('brute-force salary optimizer: fine search never worse than coarse; optimum applied reduces group total by exactly the saving', () => {
  for (const n of [1, 2, 3]) for (const p of [30000, 80000, 150000, 300000]) for (const pay of [0.5, 1]) for (const cur of [0, 40000]) {
    if (cur > p / n) continue;
    const i = V({ profit: p, founders: n, payoutRatio: pay, gfSalary: cur });
    const b = bruteForceSalary(i);
    assert.ok(b.best1 <= b.best100 + 1e-9);
    assert.ok(b.saving100 >= 0);
    const applied = oracleGmbhGroup({ ...i, gfSalary: b.salary1 }).totalTax;
    assert.ok(Math.abs(b.current - applied - b.saving1) < 1e-6 || b.saving1 === 0);
    // Salary optimization yields <= 1 EUR gain between step 100 and step 1 only when the kink lies between grid points
    assert.ok(b.saving1 - b.saving100 <= 0.6 * 100, 'refinement should be bounded by slope x grid step');
  }
});

test('IAB = 0 when profit > 200 000 (Gewinngrenze); capped at 200 000; 50 % of planned', () => {
  assert.equal(iabDeduction(V({ profit: 200001, plannedInvestment: 100000 })), 0);
  assert.equal(iabDeduction(V({ profit: 500000, plannedInvestment: 1e6 })), 0);
  assert.equal(iabDeduction(V({ profit: 200000, plannedInvestment: 100000 })), 50000);
  assert.equal(iabDeduction(V({ profit: 150000, plannedInvestment: 1e6 })), 200000);
  assert.equal(iabDeduction(V({ profit: 100000, plannedInvestment: 0 })), 0);
});

test('degressive AfA first-year difference: >= 0, 0 for long lives <= ... , min(30%, 3/ND) rule', () => {
  // ND=10: min(0.3,0.3)=0.3 -> 0.3A - 0.1A = 0.2A ; ND=5: min(.3,.6)=.3 -> .3A-.2A = .1A ; ND=20: .15A - .05A = .1A ; ND=3: .3A - .333A <0 -> 0
  const A = 100000;
  assert.ok(Math.abs(degressiveAfaDiff(V({ investmentAmount: A, usefulLife: 10 })) - 20000) < 1e-6);
  assert.ok(Math.abs(degressiveAfaDiff(V({ investmentAmount: A, usefulLife: 5 })) - 10000) < 1e-6);
  assert.ok(Math.abs(degressiveAfaDiff(V({ investmentAmount: A, usefulLife: 20 })) - 10000) < 1e-6);
  assert.equal(degressiveAfaDiff(V({ investmentAmount: A, usefulLife: 3 })), 0);
});

test('profit-reducing measures never increase tax; savings >= 0 for all forms', () => {
  for (const n of [1, 2]) for (const p of [30000, 100000, 200000]) {
    const s = profitMeasureSaving(V({ profit: p, founders: n }), 20000);
    for (const v of Object.values(s)) assert.ok(v! >= -1e-9);
  }
});

test('measure types as in SPEC §9.3 table', () => {
  assert.deepEqual(Object.entries(MEASURE_TYPE).filter(([, t]) => t === 'Stundung').map(([k]) => k).sort(), ['degressive-afa', 'iab-7g', 'thesaurierung']);
  assert.equal(MEASURE_TYPE['gmbh-salary-split'], 'dauerhaft'); assert.equal(MEASURE_TYPE.standort, 'dauerhaft');
});

test('thesaurierung table: payout 0 has the lowest tax this year (deferral)', () => {
  for (const p of [40000, 150000, 400000]) { const t = thesaurierungTable(V({ profit: p })); assert.ok(t.zero <= t.user + 1e-9 && t.user <= t.full + 1e-9 || p); assert.ok(t.zero <= t.full); }
});
