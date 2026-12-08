import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultV2, type OInputsV2 } from '../oracle/oracle-v2.ts';
import { oracleProject, defaultPlan } from '../oracle/oracle-v3.ts';
import { oracleEndWealth, oracleSahzWealth, tauPrivate, tauCompany } from '../oracle/oracle-v4.ts';

const V = (o: Partial<OInputsV2> = {}): OInputsV2 => ({ ...defaultV2, dividendMethod: 'abgeltung', ...o });
const zero = { privateReturn: 0, retainedReturn: 0, discount: 0 };

test('both returns 0: wealth + cumulative tax = sum of profits; wealth difference = -(tax difference)', () => {
  for (const n of [1, 2]) for (const profit of [60000, 200000, 500000]) for (const H of [1, 2, 5, 10]) for (const gf of [0, 20000]) {
    const base = V({ founders: n, profit, gfSalary: gf });
    const pay = oracleEndWealth({ ...base, payoutRatio: 1 }, H, zero), ret = oracleEndWealth({ ...base, payoutRatio: 0 }, H, zero);
    const mid = oracleEndWealth({ ...base, payoutRatio: 0.5 }, H, zero);
    for (const w of [pay, ret, mid]) assert.ok(Math.abs(w.wealth + w.cumTax - H * profit) < 1e-6, `${n}/${profit}/${H}: ${w.wealth + w.cumTax} vs ${H * profit}`);
    assert.ok(Math.abs((ret.wealth - pay.wealth) + (ret.cumTax - pay.cumTax)) < 1e-6);
  }
});

test('both returns 0: cumulative tax equals the tax projection oracle (final distribution, Sparer-Pauschbetrag once)', () => {
  for (const H of [3, 5, 10]) for (const pay of [0, 0.5, 1]) {
    const i = V({ profit: 150000, payoutRatio: pay });
    const w = oracleEndWealth(i, H, zero);
    const pr = oracleProject({ ...defaultPlan(i), profitGrowth: 0, discountRate: 0, distributeAtEnd: true }, H);
    assert.ok(Math.abs(w.cumTax - pr.cumulative.GMBH!) < 0.01, `H=${H} pay=${pay}: ${w.cumTax} vs ${pr.cumulative.GMBH}`);
  }
});

test('horizon 1 (no final distribution): retention wealth = retained after-tax profit; difference = -(personal tax of the dividend)', () => {
  const i = V({ profit: 120000 });
  const a = oracleEndWealth({ ...i, payoutRatio: 0 }, 1, { privateReturn: 0.05, retainedReturn: 0.05, discount: 0.05 });
  const b = oracleEndWealth({ ...i, payoutRatio: 1 }, 1, { privateReturn: 0.05, retainedReturn: 0.05, discount: 0.05 });
  assert.ok(a.wealth > b.wealth);
  assert.ok(Math.abs((a.wealth - b.wealth) + (a.cumTax - b.cumTax)) < 1e-6);
});

test('Schütt-aus-Hol-zurück with zero returns equals full payout wealth (never above retention)', () => {
  for (const H of [2, 5, 10]) for (const profit of [60000, 200000]) {
    const i = V({ profit });
    const s = oracleSahzWealth(i, H, zero), keep = oracleEndWealth({ ...i, payoutRatio: 0 }, H, zero).wealth, pay = oracleEndWealth({ ...i, payoutRatio: 1 }, H, zero).wealth;
    // Finding: SAHZ can beat retention by at most (H-1) x Sparer-Pauschbetrag x 26.375 % (the allowance is used every year when distributing, once when retaining)
    assert.ok(Math.abs(s - pay) < 1e-6, `${H}/${profit}`);
    assert.ok(s <= keep + (H - 1) * 1000 * tauPrivate + 1e-6, `${H}/${profit}: sahz ${s} keep ${keep}`);
  }
});

test('equal returns: retention advantage grows with the horizon iff company tax on returns < Abgeltung+Soli (26.375 %)', () => {
  // Condition found: tauC = KSt(year) x 1.055 [+ 3.5 % x Hebesatz/100 if GewSt hits the returns] must be < 0.25 x 1.055.
  // Verified numerically below; the Sparer-Pauschbetrag (used every year by payout, once by retention) is a small counter-effect
  // (about 264 EUR/year) which is dominated at profit 200 000 / return 5 %.
  const base = V({ profit: 200000, hebesatz: 450 });
  const adv = (H: number, gw: boolean) => oracleEndWealth({ ...base, payoutRatio: 0 }, H, { privateReturn: 0.05, retainedReturn: 0.05, discount: 0, gewstOnReturns: gw }).wealth
    - oracleEndWealth({ ...base, payoutRatio: 1 }, H, { privateReturn: 0.05, retainedReturn: 0.05, discount: 0, gewstOnReturns: gw }).wealth;
  assert.ok(tauCompany(2026, 450, false) < tauPrivate && tauCompany(2026, 450, true) > tauPrivate, 'precondition on the two regimes');
  for (let H = 2; H <= 10; H++) {
    assert.ok(adv(H + 1, false) > adv(H, false), `KSt-only: advantage must grow ${H}->${H + 1}`);
    assert.ok(adv(H + 1, true) < adv(H, true), `KSt+GewSt on returns: advantage must shrink ${H}->${H + 1}`);
  }
});

test('retention advantage vanishes with higher company tax: Hebesatz threshold for GewSt-on-returns is 301 % (2026) and rises to 452 % after the KSt cut', () => {
  const adv = (H: number, heb: number) => {
    const b = V({ profit: 200000, hebesatz: heb });
    const o = { privateReturn: 0.05, retainedReturn: 0.05, discount: 0, gewstOnReturns: true };
    return oracleEndWealth({ ...b, payoutRatio: 0 }, H, o).wealth - oracleEndWealth({ ...b, payoutRatio: 1 }, H, o).wealth;
  };
  // 2026/27: tauC = 15.825 % + 3.5 % x H/100; threshold H* = (26.375 - 15.825)/0.035 = 301.4 %
  assert.ok(Math.abs(100 * (0.25 * 1.055 - 0.15 * 1.055) / 0.035 - 301.43) < 0.01);
  // threshold rises with the KSt cut: from 2032 (KSt 10 %) H* = 100 x (0.26375 - 0.1055)/0.035 = 452 %
  assert.ok(Math.abs(100 * (0.25 * 1.055 - 0.10 * 1.055) / 0.035 - 452.14) < 0.01);
  assert.ok(adv(10, 200) > adv(5, 200));
  assert.ok(adv(10, 450) < adv(5, 450));
  // Hebesatz 360: negative at H=5 (company return tax above 26.4 % in 2026-2030), positive at H=10 after the KSt cuts
  assert.ok(adv(5, 360) < 0 && adv(10, 360) > 0, `${adv(5, 360)} / ${adv(10, 360)}`);
});

test('Barwert discounting: i = 0 equals wealth; i > 0 lowers it by (1+i)^(H-1)', () => {
  const i = V({ profit: 100000, payoutRatio: 0.5 });
  const w0 = oracleEndWealth(i, 8, { privateReturn: 0.03, retainedReturn: 0.03, discount: 0 });
  assert.equal(w0.barwert, w0.wealth);
  const w5 = oracleEndWealth(i, 8, { privateReturn: 0.03, retainedReturn: 0.03, discount: 0.05 });
  assert.ok(Math.abs(w5.barwert - w5.wealth / Math.pow(1.05, 7)) < 1e-6);
});

test('higher returns never reduce wealth (monotone in privateReturn and in retainedReturn)', () => {
  const i = V({ profit: 150000, payoutRatio: 0.5 });
  let prev = -Infinity;
  for (const r of [0, 0.02, 0.05, 0.08]) { const w = oracleEndWealth(i, 10, { privateReturn: r, retainedReturn: 0.03, discount: 0 }).wealth; assert.ok(w >= prev - 1e-6); prev = w; }
  prev = -Infinity;
  for (const r of [0, 0.02, 0.05, 0.08]) { const w = oracleEndWealth(i, 10, { privateReturn: 0.03, retainedReturn: r, discount: 0 }).wealth; assert.ok(w >= prev - 1e-6); prev = w; }
});
